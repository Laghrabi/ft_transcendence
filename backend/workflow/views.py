# ALL business rules, transitions, locks, & teammate
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsApprovedUser
from workflow.models import Blocker, Case, Task
from workflow.permissions import can_access_case, filter_accessible_cases
from workflow.serializers import (
    BlockerCreateSerializer,
    BlockerSerializer,
    CaseCreateSerializer,
    CaseSerializer,
    CaseUpdateSerializer,
    TaskCreateSerializer,
    TaskReassignSerializer,
    TaskSerializer,
    TaskUpdateSerializer,
)
from workflow.services.blockers import report_blocker, resolve_blocker
from workflow.services.cases import (
    close_case,
    create_case,
    reopen_case,
    update_case,
)
from workflow.services.tasks import (
    cancel_task,
    complete_task,
    create_and_assign_task,
    reassign_task,
    start_task,
    update_task,
)


def _case_queryset():
    return Case.objects.select_related(
        "lead_department",
        "created_by",
        "closed_by",
    ).prefetch_related("members")


def _task_queryset():
    return Task.objects.select_related(
        "case",
        "assigned_department",
        "original_assigner",
        "current_assignee",
    )


def _blocker_queryset():
    return Blocker.objects.select_related(
        "task",
        "task__case",
        "reported_by",
        "resolver_user",
        "resolver_department",
        "resolved_by",
    )


# ---------------------------------------------------------------------------
# Case Views
# ---------------------------------------------------------------------------

class CaseListCreateView(APIView):
    permission_classes = [IsApprovedUser]

    def get(self, request):
        queryset = filter_accessible_cases(_case_queryset(), request.user)

        case_status = request.query_params.get("status")
        if case_status:
            queryset = queryset.filter(status=case_status)

        priority = request.query_params.get("priority")
        if priority:
            queryset = queryset.filter(priority=priority)

        lead_department = request.query_params.get("lead_department")
        if lead_department:
            queryset = queryset.filter(lead_department_id=lead_department)

        serializer = CaseSerializer(queryset.order_by("-created_at"), many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = CaseCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        case = create_case(
            actor=request.user,
            title=data["title"],
            description=data.get("description", ""),
            case_type=data["case_type"],
            priority=data["priority"],
            lead_department=data["lead_department"],
            first_task_data=data.get("first_task"),
        )
        return Response(CaseSerializer(case).data, status=status.HTTP_201_CREATED)


class CaseDetailView(APIView):
    permission_classes = [IsApprovedUser]

    def get(self, request, case_id):
        case = get_object_or_404(_case_queryset(), pk=case_id)
        if not can_access_case(request.user, case):
            raise PermissionDenied("You do not have access to this case.")
        return Response(CaseSerializer(case).data, status=status.HTTP_200_OK)

    def patch(self, request, case_id):
        case = get_object_or_404(Case, pk=case_id)
        if not can_access_case(request.user, case):
            raise PermissionDenied("You do not have access to this case.")

        serializer = CaseUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        updated_case = update_case(
            actor=request.user,
            case_id=case.pk,
            validated_data=serializer.validated_data,
        )
        return Response(CaseSerializer(updated_case).data, status=status.HTTP_200_OK)


class CaseCloseView(APIView):
    permission_classes = [IsApprovedUser]

    def post(self, request, case_id):
        case = get_object_or_404(Case, pk=case_id)
        if not can_access_case(request.user, case):
            raise PermissionDenied("You do not have access to this case.")

        closed_case = close_case(actor=request.user, case_id=case.pk)
        return Response(CaseSerializer(closed_case).data, status=status.HTTP_200_OK)


class CaseReopenView(APIView):
    permission_classes = [IsApprovedUser]

    def post(self, request, case_id):
        case = get_object_or_404(Case, pk=case_id)
        if not can_access_case(request.user, case):
            raise PermissionDenied("You do not have access to this case.")

        reopened_case = reopen_case(actor=request.user, case_id=case.pk)
        return Response(CaseSerializer(reopened_case).data, status=status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# Task Views
# ---------------------------------------------------------------------------

class TaskListCreateView(APIView):
    permission_classes = [IsApprovedUser]

    def get(self, request):
        accessible_cases = filter_accessible_cases(Case.objects.all(), request.user)
        queryset = _task_queryset().filter(case__in=accessible_cases)

        case_id = request.query_params.get("case")
        if case_id:
            queryset = queryset.filter(case_id=case_id)

        task_status = request.query_params.get("status")
        if task_status:
            queryset = queryset.filter(status=task_status)

        department_id = request.query_params.get("assigned_department")
        if department_id:
            queryset = queryset.filter(assigned_department_id=department_id)

        assignee_id = request.query_params.get("current_assignee")
        if assignee_id:
            queryset = queryset.filter(current_assignee_id=assignee_id)

        serializer = TaskSerializer(queryset.order_by("-created_at"), many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = TaskCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        task = create_and_assign_task(
            actor=request.user,
            case=data["case"],
            title=data["title"],
            description=data.get("description", ""),
            assigned_department=data["assigned_department"],
            current_assignee=data["current_assignee"],
            due_at=data.get("due_at"),
        )
        return Response(TaskSerializer(task).data, status=status.HTTP_201_CREATED)


class TaskDetailView(APIView):
    permission_classes = [IsApprovedUser]

    def get(self, request, task_id):
        task = get_object_or_404(_task_queryset(), pk=task_id)
        if not can_access_case(request.user, task.case):
            raise PermissionDenied("You do not have access to this task.")
        return Response(TaskSerializer(task).data, status=status.HTTP_200_OK)

    def patch(self, request, task_id):
        task = get_object_or_404(Task.objects.select_related("case"), pk=task_id)
        if not can_access_case(request.user, task.case):
            raise PermissionDenied("You do not have access to this task.")

        serializer = TaskUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        updated_task = update_task(
            actor=request.user,
            task_id=task.pk,
            validated_data=serializer.validated_data,
        )
        return Response(TaskSerializer(updated_task).data, status=status.HTTP_200_OK)


class TaskStartView(APIView):
    permission_classes = [IsApprovedUser]

    def post(self, request, task_id):
        task = get_object_or_404(Task.objects.select_related("case"), pk=task_id)
        if not can_access_case(request.user, task.case):
            raise PermissionDenied("You do not have access to this task.")

        started_task = start_task(actor=request.user, task_id=task.pk)
        return Response(TaskSerializer(started_task).data, status=status.HTTP_200_OK)


class TaskCompleteView(APIView):
    permission_classes = [IsApprovedUser]

    def post(self, request, task_id):
        task = get_object_or_404(Task.objects.select_related("case"), pk=task_id)
        if not can_access_case(request.user, task.case):
            raise PermissionDenied("You do not have access to this task.")

        completed_task = complete_task(actor=request.user, task_id=task.pk)
        return Response(TaskSerializer(completed_task).data, status=status.HTTP_200_OK)


class TaskReassignView(APIView):
    permission_classes = [IsApprovedUser]

    def post(self, request, task_id):
        task = get_object_or_404(Task.objects.select_related("case"), pk=task_id)
        if not can_access_case(request.user, task.case):
            raise PermissionDenied("You do not have access to this task.")

        serializer = TaskReassignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        reassigned_task = reassign_task(
            actor=request.user,
            task_id=task.pk,
            new_assignee=data["new_assignee"],
            new_department=data["new_department"],
        )
        return Response(TaskSerializer(reassigned_task).data, status=status.HTTP_200_OK)


class TaskCancelView(APIView):
    permission_classes = [IsApprovedUser]

    def post(self, request, task_id):
        task = get_object_or_404(Task.objects.select_related("case"), pk=task_id)
        if not can_access_case(request.user, task.case):
            raise PermissionDenied("You do not have access to this task.")

        cancelled_task = cancel_task(actor=request.user, task_id=task.pk)
        return Response(TaskSerializer(cancelled_task).data, status=status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# Blocker Views
# ---------------------------------------------------------------------------

class TaskBlockerListCreateView(APIView):
    permission_classes = [IsApprovedUser]

    def get(self, request, task_id):
        task = get_object_or_404(Task.objects.select_related("case"), pk=task_id)
        if not can_access_case(request.user, task.case):
            raise PermissionDenied("You do not have access to this task.")

        blockers = _blocker_queryset().filter(task=task).order_by("-reported_at")
        return Response(BlockerSerializer(blockers, many=True).data, status=status.HTTP_200_OK)

    def post(self, request, task_id):
        task = get_object_or_404(Task.objects.select_related("case"), pk=task_id)
        if not can_access_case(request.user, task.case):
            raise PermissionDenied("You do not have access to this task.")

        serializer = BlockerCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        blocker = report_blocker(
            actor=request.user,
            task_id=task.pk,
            reason=data["reason"],
            description=data.get("description", ""),
            priority=data["priority"],
            resolver_user=data.get("resolver_user"),
            resolver_department=data.get("resolver_department"),
            due_at=data.get("due_at"),
        )
        return Response(BlockerSerializer(blocker).data, status=status.HTTP_201_CREATED)


class BlockerResolveView(APIView):
    permission_classes = [IsApprovedUser]

    def post(self, request, blocker_id):
        blocker = get_object_or_404(Blocker.objects.select_related("task__case"), pk=blocker_id)
        if not can_access_case(request.user, blocker.task.case):
            raise PermissionDenied("You do not have access to this blocker.")

        resolved_blocker = resolve_blocker(actor=request.user, blocker_id=blocker.pk)
        return Response(BlockerSerializer(resolved_blocker).data, status=status.HTTP_200_OK)