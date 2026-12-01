from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from accounts.permissions import (
    can_close_case,
    can_create_case,
    can_reopen_case,
    can_update_case,
)
from audit.services import record_audit_event
from organizations.models import Department
from workflow.models import Case, Priority, Task
from workflow.services.tasks import create_and_assign_task


@transaction.atomic
def create_case(
    *,
    actor,
    title,
    case_type,
    lead_department,
    description="",
    priority=Priority.MEDIUM,
    first_task_data=None,
):
    """Create a new open Case, add creator as a member, and optionally create its first task."""
    department = Department.objects.select_for_update().get(pk=lead_department.pk)

    if not department.is_active:
        raise ValidationError({"lead_department": ["Cannot create a case in an inactive department."]})

    if not can_create_case(actor, department):
        raise PermissionDenied("You do not have permission to create cases in this department.")

    case = Case.objects.create(
        title=title,
        description=description,
        case_type=case_type,
        priority=priority,
        status=Case.Status.OPEN,
        lead_department=department,
        created_by=actor,
    )
    case.members.add(actor)

    record_audit_event(
        actor=actor,
        action="case.created",
        target=case,
        metadata={
            "case_id": case.pk,
            "lead_department_id": department.pk,
            "priority": case.priority,
        },
    )

    if first_task_data:
        create_and_assign_task(
            actor=actor,
            case=case,
            title=first_task_data["title"],
            description=first_task_data.get("description", ""),
            assigned_department=first_task_data["assigned_department"],
            current_assignee=first_task_data["current_assignee"],
            due_at=first_task_data.get("due_at"),
        )

    return case


@transaction.atomic
def update_case(*, actor, case_id, validated_data):
    """Update permitted fields on an open Case."""
    case = Case.objects.select_for_update().get(pk=case_id)

    if case.status != Case.Status.OPEN:
        raise ValidationError({"detail": "Closed cases cannot be modified."})

    if not can_update_case(actor, case):
        raise PermissionDenied("You do not have permission to update this case.")

    allowed_fields = ("title", "description", "case_type", "priority")
    updated_fields = []
    for field_name in allowed_fields:
        if field_name in validated_data:
            setattr(case, field_name, validated_data[field_name])
            updated_fields.append(field_name)

    if updated_fields:
        updated_fields.append("updated_at")
        case.save(update_fields=updated_fields)
        record_audit_event(
            actor=actor,
            action="case.updated",
            target=case,
            metadata={
                "case_id": case.pk,
                "updated_fields": [f for f in updated_fields if f != "updated_at"],
            },
        )

    return case


@transaction.atomic
def close_case(*, actor, case_id):
    """Close an open Case once all of its tasks are completed or cancelled."""
    case = Case.objects.select_for_update().get(pk=case_id)

    if case.status != Case.Status.OPEN:
        raise ValidationError({"detail": "This case is already closed."})

    if not can_close_case(actor, case):
        raise PermissionDenied("You do not have permission to close this case.")

    if case.tasks.filter(status__in=Task.ACTIVE_STATUSES).exists():
        raise ValidationError({"detail": "Cannot close a case while active tasks remain."})

    case.status = Case.Status.CLOSED
    case.closed_by = actor
    case.completed_at = timezone.now()
    case.save(update_fields=["status", "closed_by", "completed_at", "updated_at"])

    record_audit_event(
        actor=actor,
        action="case.closed",
        target=case,
        metadata={
            "case_id": case.pk,
            "closed_by_id": actor.pk,
        },
    )

    return case


@transaction.atomic
def reopen_case(*, actor, case_id):
    """Reopen a previously closed Case."""
    case = Case.objects.select_for_update().get(pk=case_id)

    if case.status != Case.Status.CLOSED:
        raise ValidationError({"detail": "Only closed cases can be reopened."})

    if not can_reopen_case(actor, case):
        raise PermissionDenied("You do not have permission to reopen this case.")

    case.status = Case.Status.OPEN
    case.closed_by = None
    case.completed_at = None
    case.save(update_fields=["status", "closed_by", "completed_at", "updated_at"])

    record_audit_event(
        actor=actor,
        action="case.reopened",
        target=case,
        metadata={
            "case_id": case.pk,
            "reopened_by_id": actor.pk,
        },
    )

    return case