from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from rest_framework.exceptions import ValidationError
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from accounts.models import User
from .models import (
    Department,
    DepartmentMembership,
    Role,
)
from accounts.permissions import (
    IsApprovedUser,
    can_manage_department,
    is_active_approved_user,
    can_view_inactive_staff,
)
from audit.services import record_audit_event
from .serializers import (
    PublicDepartmentSerializer,
    DepartmentSerializer,
    DepartmentCreateSerializer,
    DepartmentMembershipSerializer,
    RoleSerializer,
    TransferDepartmentAdministratorSerializer,
)
from django.db.models import Q, Prefetch
from workflow.models import Case, Task

def _save_department(serializer):
    """
    Save a department and convert duplicate name constraint
    violations into API validation errors.
    """

    try:
        with transaction.atomic():
            return serializer.save()

    except IntegrityError as exc:
        database_error = exc.__cause__

        diagnostics = getattr(
            database_error,
            "diag",
            None,
        )

        constraint_name = getattr(
            diagnostics,
            "constraint_name",
            None,
        )

        if (
            getattr(database_error, "sqlstate", None) == "23505"
            and constraint_name in (
                "unique_department_name_ci",
                "accounts_department_name_key",
            )
        ):
            raise ValidationError({
                "name": [
                    "A department with this name already exists."
                ]
            }) from exc

        raise

def _department_queryset():
    administrator_memberships = (
        DepartmentMembership.objects.filter(
            role__name="Administrator"
        ).select_related("user").order_by("id")
    )

    return Department.objects.prefetch_related(
        Prefetch(
            "departmentmembership_set",
            queryset=administrator_memberships,
            to_attr="administrator_memberships",
        )
    )

@method_decorator(csrf_protect, name="dispatch")
class DepartmentListCreateView(APIView):
    """
    List and create departments.

    Anyone can list departments.

    Superusers and approved department administrators
    can create departments and appoint their Administrator.
    """

    permission_classes = [IsApprovedUser]

    def get_permissions(self):

        if self.request.method == "GET":
            return [AllowAny()]

        return super().get_permissions()

    def get(self, request):

        if is_active_approved_user(request.user):
            departments = _department_queryset().order_by("id")

            serializer = DepartmentSerializer(
                departments,
                many=True,
            )
        else:
            departments = Department.objects.all().order_by("id")

            serializer = PublicDepartmentSerializer(
                departments,
                many=True,
            )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )

    def post(self, request):

        if not request.user.is_superuser:

            is_administrator = DepartmentMembership.objects.filter(
                user=request.user,
                role__name="Administrator",
                department__is_active=True
            ).exists()

            if not is_administrator:
                return Response(
                    data={
                        "message": "Administrator access required."
                    },
                    status=status.HTTP_403_FORBIDDEN
                )

        serializer = DepartmentCreateSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        administrator = serializer.validated_data["administrator"]

        with transaction.atomic():

            department = _save_department(serializer)

            administrator_membership = DepartmentMembership.objects.get(
                user=administrator,
                department=department,
                role__name="Administrator"
            )

            record_audit_event(
                actor=request.user,
                action="department.created",
                target=department,
                metadata={
                    "administrator_id": administrator.id,
                    "administrator_membership_id": (
                        administrator_membership.id
                    ),
                    "is_active": department.is_active,
                    "accepts_new_tasks": department.accepts_new_tasks,
                }
            )

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )

@method_decorator(csrf_protect, name="dispatch")
class DepartmentDetailView(APIView):
    """
    Manage updates to existing departments.

    Only system superusers can update department information.

    Inactive departments cannot be modified.

    Successful changes are recorded in the audit trail.
    """

    permission_classes = [IsApprovedUser]

    def get(self, request, department_id):
        department = get_object_or_404(
            _department_queryset(),
            id=department_id,
        )

        serializer = DepartmentSerializer(department)

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )

    def patch(self, request, department_id):
        """
        Update an active department's name or description.
        """

        if not request.user.is_superuser:
            return Response(
                data={
                    "message": "Administrator access required."
                },
                status=status.HTTP_403_FORBIDDEN
            )

        with transaction.atomic():

            department = get_object_or_404(
                Department.objects.select_for_update(),
                id=department_id
            )

            if not department.is_active:
                return Response(
                    data={
                        "message": "Cannot edit an inactive department."
                    },
                    status=status.HTTP_409_CONFLICT
                )

            serializer = DepartmentSerializer(
                department,
                data=request.data,
                partial=True
            )

            serializer.is_valid(raise_exception=True)

            changes = {}

            new_name = serializer.validated_data.get(
                "name",
                department.name
            )

            if new_name != department.name:
                changes["name"] = {
                    "old": department.name,
                    "new": new_name,
                }

            new_description = serializer.validated_data.get(
                "description",
                department.description
            )

            if new_description != department.description:
                changes["description"] = {
                    "old": department.description,
                    "new": new_description,
                }

            if changes:

                _save_department(serializer)

                record_audit_event(
                    actor=request.user,
                    action="department.updated",
                    target=department,
                    metadata={
                        "changes": changes,
                    }
                )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )

@method_decorator(csrf_protect, name="dispatch")
class DepartmentMembershipListCreateView(APIView):
    """
    List and create department memberships.

    Approved users can view memberships.

    Superusers can create memberships, but each department
    can have only one Administrator.
    """

    permission_classes = [IsApprovedUser]

    def get(self, request):

        memberships = DepartmentMembership.objects.select_related(
            "user",
            "user__requested_role",
            "role",
        ).order_by("id")

        if not request.user.is_superuser:
            memberships = memberships.filter(
                user__approval_status="approved"
            )

            if not can_view_inactive_staff(request.user):
                memberships = memberships.filter(
                    user__is_active=True
                )

        department_id = request.query_params.get("department_id")

        if department_id is not None:

            if not department_id.isdecimal() or int(department_id) < 1:
                return Response(
                    data={
                        "department_id": [
                            "A positive integer is required."
                        ]
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            memberships = memberships.filter(
                department_id=int(department_id)
            )

        serializer = DepartmentMembershipSerializer(
            memberships,
            many=True
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )

    def post(self, request):

        if not request.user.is_superuser:

            is_administrator = DepartmentMembership.objects.filter(
                user=request.user,
                role__name="Administrator",
                department__is_active=True
            ).exists()

            if not is_administrator:
                return Response(
                    data={
                        "message": "Administrator access required."
                    },
                    status=status.HTTP_403_FORBIDDEN
                )

        serializer = DepartmentMembershipSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        user = serializer.validated_data["user"]
        department = serializer.validated_data["department"]

        with transaction.atomic():

            department = get_object_or_404(
                Department.objects.select_for_update(),
                id=department.id
            )

            if not department.is_active:
                return Response(
                    data={
                        "message": (
                            "Cannot modify memberships "
                            "of an inactive department."
                        )
                    },
                    status=status.HTTP_409_CONFLICT
                )

            if not request.user.is_superuser:

                if not can_manage_department(
                    request.user,
                    department.id
                ):
                    return Response(
                        data={
                            "message": (
                                "You cannot add staff "
                                "to this department."
                            )
                        },
                        status=status.HTTP_403_FORBIDDEN
                    )

            user = get_object_or_404(
                User.objects.select_for_update(),
                id=user.id
            )

            if not user.is_active or user.approval_status != "approved":
                return Response(
                    data={
                        "user": [
                            "Only active, approved staff can be "
                            "assigned to departments."
                        ]
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            if (
                user.requested_role_id is None
                or user.requested_role.name not in ("Nurse", "Doctor")
            ):
                return Response(
                    data={
                        "user": [
                            "Only staff registered as a Nurse or Doctor "
                            "can be added to a department."
                        ]
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            if DepartmentMembership.objects.filter(
                user=user,
                department=department
            ).exists():
                return Response(
                    data={
                        "message": (
                            "This user already belongs "
                            "to this department."
                        )
                    },
                    status=status.HTTP_409_CONFLICT
                )

            membership = serializer.save(
                user=user,
                department=department,
                role=user.requested_role
            )

            record_audit_event(
                actor=request.user,
                action="department.membership.created",
                target=membership,
                metadata={
                    "user_id": membership.user_id,
                    "department_id": membership.department_id,
                    "role_id": membership.role_id,
                }
            )

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )

@method_decorator(csrf_protect, name="dispatch")
class DepartmentMembershipDetailView(APIView):
    """
    Manage department membership role updates and deletion.

    Superusers can change roles across all departments.

    Department administrators can change roles only within
    departments they manage.

    Each department must have exactly one Administrator.
    """

    permission_classes = [IsApprovedUser]

    def delete(self, request, membership_id):

        if not request.user.is_superuser:

            is_administrator = DepartmentMembership.objects.filter(
                user=request.user,
                role__name="Administrator",
                department__is_active=True
            ).exists()

            if not is_administrator:
                return Response(
                    data={
                        "message": "Administrator access required."
                    },
                    status=status.HTTP_403_FORBIDDEN
                )

        with transaction.atomic():

            membership = get_object_or_404(
                DepartmentMembership,
                id=membership_id
            )

            department = get_object_or_404(
                Department.objects.select_for_update(),
                id=membership.department_id
            )

            if not department.is_active:
                return Response(
                    data={
                        "message": (
                            "Cannot modify memberships "
                            "of an inactive department."
                        )
                    },
                    status=status.HTTP_409_CONFLICT
                )

            membership = get_object_or_404(
                DepartmentMembership.objects.select_for_update(),
                id=membership_id,
                department=department
            )

            if not request.user.is_superuser:

                if not can_manage_department(
                    request.user,
                    membership.department_id
                ):
                    return Response(
                        data={
                            "message": (
                                "You cannot remove staff "
                                "from this department."
                            )
                        },
                        status=status.HTTP_403_FORBIDDEN
                    )

            if membership.role.name == "Administrator":

                another_administrator_exists = (
                    DepartmentMembership.objects.filter(
                        department=department,
                        role__name="Administrator"
                    ).exclude(
                        id=membership.id
                    ).exists()
                )

                if not another_administrator_exists:
                    return Response(
                        data={
                            "message": (
                                "Cannot delete the department's "
                                "only Administrator."
                            )
                        },
                        status=status.HTTP_409_CONFLICT
                    )

            if _membership_has_unfinished_tasks(membership):
                return Response(
                    data={
                        "message": (
                            "Cannot remove this department membership "
                            "while the staff member has unfinished task "
                            "responsibilities in this department."
                        )
                    },
                    status=status.HTTP_409_CONFLICT
                )

            record_audit_event(
                actor=request.user,
                action="department.membership.deleted",
                target=membership,
                metadata={
                    "user_id": membership.user_id,
                    "department_id": membership.department_id,
                    "role_id": membership.role_id,
                    "role_name": membership.role.name,
                }
            )

            membership.delete()

        return Response(
            status=status.HTTP_204_NO_CONTENT
        )

@method_decorator(csrf_protect, name="dispatch")
class RoleListCreateView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        roles = Role.objects.filter(
            name__in=["Nurse", "Doctor"]
        ).order_by("id")

        serializer = RoleSerializer(roles, many=True)

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )

@method_decorator(csrf_protect, name="dispatch")
class TransferDepartmentAdministratorView(APIView):
    """
    Transfer department administration to another staff member.

    Only the superuser or the current Department Administrator
    can perform this operation.

    The previous Administrator keeps their department membership
    and returns to their original Nurse or Doctor role.

    A superuser without a clinical profession has their temporary
    department membership removed.

    Successful transfers are recorded in the audit trail.
    """

    permission_classes = [IsApprovedUser]

    def post(self, request, department_id):

        with transaction.atomic():

            department = get_object_or_404(
                Department.objects.select_for_update(),
                id=department_id
            )

            if not department.is_active:
                return Response(
                    data={
                        "message": (
                            "Cannot transfer administration "
                            "of an inactive department."
                        )
                    },
                    status=status.HTTP_409_CONFLICT
                )

            if not request.user.is_superuser:

                if not can_manage_department(
                    request.user,
                    department.id
                ):
                    return Response(
                        data={
                            "message": (
                                "You cannot transfer administration "
                                "of this department."
                            )
                        },
                        status=status.HTTP_403_FORBIDDEN
                    )

            serializer = TransferDepartmentAdministratorSerializer(
                data=request.data
            )

            serializer.is_valid(raise_exception=True)

            new_administrator = serializer.validated_data[
                "new_administrator"
            ]

            new_administrator = get_object_or_404(
                User.objects.select_for_update(),
                id=new_administrator.id
            )

            if (
                not new_administrator.is_active
                or new_administrator.approval_status != "approved"
            ):
                return Response(
                    data={
                        "message": (
                            "The new Administrator must be "
                            "an active, approved user."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            if (
                not new_administrator.is_superuser
                and (
                    new_administrator.requested_role_id is None
                    or new_administrator.requested_role.name
                    not in ("Nurse", "Doctor")
                )
            ):
                return Response(
                    data={
                        "message": (
                            "A staff Administrator must have "
                            "a registered Nurse or Doctor profession."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            administrator_role = Role.objects.get(
                name="Administrator"
            )

            current_administrators = (
                DepartmentMembership.objects.select_for_update().filter(
                    department=department,
                    role=administrator_role
                )
            )

            if current_administrators.count() != 1:
                return Response(
                    data={
                        "message": (
                            "This department must have exactly one "
                            "current Administrator before transferring."
                        )
                    },
                    status=status.HTTP_409_CONFLICT
                )

            current_membership = current_administrators.first()

            if current_membership.user_id == new_administrator.id:
                return Response(
                    data={
                        "message": (
                            "The selected user is already "
                            "this department's Administrator."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            new_membership = (
                DepartmentMembership.objects.select_for_update().filter(
                    user=new_administrator,
                    department=department
                ).first()
            )

            previous_administrator_id = current_membership.user_id
            previous_membership_id = current_membership.id

            new_administrator_was_member = (
                new_membership is not None
            )

            previous_administrator = current_membership.user

            previous_profession = previous_administrator.requested_role

            previous_administrator_remained_member = (
                previous_profession is not None
                and previous_profession.name in ("Nurse", "Doctor")
            )

            if previous_administrator_remained_member:

                current_membership.role = previous_profession

                current_membership.save(
                    update_fields=["role"]
                )

            elif previous_administrator.is_superuser:

                if _membership_has_unfinished_tasks(current_membership):
                    return Response(
                        data={
                            "message": (
                                "Cannot remove the previous Administrator's "
                                "membership while they have unfinished "
                                "task responsibilities in this department."
                            )
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                current_membership.delete()

            else:

                return Response(
                    data={
                        "message": (
                            "Cannot restore the previous Administrator's "
                            "clinical role. Assign their Nurse or Doctor "
                            "profession before transferring."
                        )
                    },
                    status=status.HTTP_409_CONFLICT
                )

            if new_membership is None:

                new_membership = DepartmentMembership.objects.create(
                    user=new_administrator,
                    department=department,
                    role=administrator_role
                )

            else:

                new_membership.role = administrator_role

                new_membership.save(
                    update_fields=["role"]
                )

            department.save(update_fields=["updated_at"])

            record_audit_event(
                actor=request.user,
                action="department.administrator.transferred",
                target=department,
                metadata={
                    "previous_administrator_id": previous_administrator_id,
                    "new_administrator_id": new_administrator.id,
                    "previous_membership_id": previous_membership_id,
                    "new_membership_id": new_membership.id,
                    "new_administrator_was_member": (
                        new_administrator_was_member
                    ),
                    "previous_administrator_remained_member": (
                        previous_administrator_remained_member
                    ),
                    "previous_restored_role_id": (
                        previous_profession.id
                        if previous_administrator_remained_member
                        else None
                    ),
                }
            )

        return Response(
            data={
                "message": (
                    "Department administration transferred successfully."
                ),
                "department_id": department.id,
                "previous_administrator_id": previous_administrator_id,
                "new_administrator_id": new_administrator.id
            },
            status=status.HTTP_200_OK
        )

@method_decorator(csrf_protect, name="dispatch")
class DeactivateDepartmentView(APIView):
    """
    Allow superusers to deactivate departments.

    Records successful department deactivations
    in the audit trail.
    """

    permission_classes = [IsApprovedUser]

    def post(self, request, department_id):

        if not request.user.is_superuser:
            return Response(
                data={
                    "message": "Superuser access required."
                },
                status=status.HTTP_403_FORBIDDEN
            )

        with transaction.atomic():

            department = get_object_or_404(
                Department.objects.select_for_update(),
                id=department_id
            )

            if not department.is_active:
                return Response(
                    data={
                        "message": "This department is already inactive."
                    },
                    status=status.HTTP_409_CONFLICT
                )

            open_cases = Case.objects.filter(
                lead_department=department,
                status=Case.Status.OPEN,
            )

            open_case_count = open_cases.count()

            unfinished_tasks = Task.objects.filter(
                Q(assigned_department=department)
                | Q(case__lead_department=department),
                status__in=Task.ACTIVE_STATUSES,
            )

            unfinished_task_count = unfinished_tasks.count()

            if open_case_count > 0 or unfinished_task_count > 0:
                return Response(
                    data={
                        "message": (
                            "Cannot deactivate a department with open "
                            "cases or unfinished tasks."
                        ),
                        "open_case_count": open_case_count,
                        "unfinished_task_count": unfinished_task_count,
                    },
                    status=status.HTTP_409_CONFLICT
                )

            department.is_active = False

            department.save(
                update_fields=["is_active", "updated_at"]
            )

            record_audit_event(
                actor=request.user,
                action="department.deactivated",
                target=department,
                metadata={
                    "previous_is_active": True,
                    "new_is_active": False,
                }
            )

        return Response(
            data={
                "message": "Department deactivated successfully."
            },
            status=status.HTTP_200_OK
        )

@method_decorator(csrf_protect, name="dispatch")
class ActivateDepartmentView(APIView):
    """
    Allow superusers to reactivate departments.

    Records successful department reactivations
    in the audit trail.
    """

    permission_classes = [IsApprovedUser]

    def post(self, request, department_id):

        if not request.user.is_superuser:
            return Response(
                data={
                    "message": "Superuser access required."
                },
                status=status.HTTP_403_FORBIDDEN
            )

        with transaction.atomic():

            department = get_object_or_404(
                Department.objects.select_for_update(),
                id=department_id
            )

            if department.is_active:
                return Response(
                    data={
                        "message": "This department is already active."
                    },
                    status=status.HTTP_409_CONFLICT
                )

            department.is_active = True

            department.save(
                update_fields=["is_active", "updated_at"]
            )

            record_audit_event(
                actor=request.user,
                action="department.activated",
                target=department,
                metadata={
                    "previous_is_active": False,
                    "new_is_active": True,
                }
            )

        return Response(
            data={
                "message": "Department activated successfully."
            },
            status=status.HTTP_200_OK
        )

@method_decorator(csrf_protect, name="dispatch")
class UpdateDepartmentTaskAcceptanceView(APIView):
    """
    Pause or resume new task assignments for a department.

    Superusers can manage any department.

    Department Administrators can manage only their own department.

    Inactive departments cannot accept new task assignments.

    Successful changes are recorded in the audit trail.
    """

    permission_classes = [IsApprovedUser]

    def patch(self, request, department_id):

        if (
            not isinstance(request.data, dict)
            or set(request.data.keys()) != {"accepts_new_tasks"}
        ):
            return Response(
                data={
                    "message": (
                        "Only the accepts_new_tasks field can be updated."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        accepts_new_tasks = request.data["accepts_new_tasks"]

        if not isinstance(accepts_new_tasks, bool):
            return Response(
                data={
                    "accepts_new_tasks": [
                        "A boolean value is required."
                    ]
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():

            department = get_object_or_404(
                Department.objects.select_for_update(),
                id=department_id
            )

            if not request.user.is_superuser:

                is_administrator = DepartmentMembership.objects.filter(
                    user=request.user,
                    department=department,
                    role__name="Administrator"
                ).exists()

                if not is_administrator:
                    return Response(
                        data={
                            "message": (
                                "You cannot manage task assignments "
                                "for this department."
                            )
                        },
                        status=status.HTTP_403_FORBIDDEN
                    )

            if not department.is_active:
                return Response(
                    data={
                        "message": (
                            "Cannot modify task assignment acceptance "
                            "of an inactive department."
                        )
                    },
                    status=status.HTTP_409_CONFLICT
                )

            previous_accepts_new_tasks = department.accepts_new_tasks

            if previous_accepts_new_tasks != accepts_new_tasks:

                department.accepts_new_tasks = accepts_new_tasks

                department.save(
                    update_fields=["accepts_new_tasks", "updated_at"]
                )

                record_audit_event(
                    actor=request.user,
                    action="department.task_acceptance.updated",
                    target=department,
                    metadata={
                        "previous_accepts_new_tasks": (
                            previous_accepts_new_tasks
                        ),
                        "new_accepts_new_tasks": accepts_new_tasks,
                    }
                )

        serializer = DepartmentSerializer(department)

        return Response(
            data=serializer.data,
            status=status.HTTP_200_OK
        )

def _membership_has_unfinished_tasks(membership):
    """
    Check whether removing a department membership
    would affect unfinished task ownership.
    """

    return Task.objects.filter(
        Q(
            current_assignee_id=membership.user_id,
            assigned_department_id=membership.department_id,
        )
        | Q(
            original_assigner_id=membership.user_id,
            case__lead_department_id=membership.department_id,
        ),
        status__in=Task.ACTIVE_STATUSES,
    ).exists()