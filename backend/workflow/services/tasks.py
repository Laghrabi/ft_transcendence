from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from accounts.permissions import (
    can_cancel_task,
    can_complete_task,
    can_create_task,
    can_reassign_task,
    can_start_task,
    can_update_task,
)
from audit.services import record_audit_event
from workflow.models import Blocker, Case, Task
from workflow.permissions import can_access_case


@transaction.atomic
def create_and_assign_task(
    *,
    actor,
    case,
    title,
    assigned_department,
    current_assignee,
    description="",
    due_at=None,
):
    """Create a new Task on an open Case, grant the assignee case access, and log an audit event."""
    locked_case = Case.objects.select_for_update().get(pk=case.pk)

    if locked_case.status != Case.Status.OPEN:
        raise ValidationError({"detail": "Cannot create tasks on a closed case."})

    if not can_access_case(actor, locked_case):
        raise PermissionDenied("You do not have access to this case.")

    if not can_create_task(actor, locked_case, current_assignee, assigned_department):
        raise PermissionDenied("You cannot assign this task to the selected recipient or department.")

    task = Task.objects.create(
        case=locked_case,
        title=title,
        description=description,
        status=Task.Status.ASSIGNED,
        assigned_department=assigned_department,
        original_assigner=actor,
        current_assignee=current_assignee,
        due_at=due_at,
    )
    locked_case.members.add(current_assignee)

    record_audit_event(
        actor=actor,
        action="task.created",
        target=task,
        metadata={
            "task_id": task.pk,
            "case_id": locked_case.pk,
            "assigned_department_id": assigned_department.pk,
            "original_assigner_id": actor.pk,
            "current_assignee_id": current_assignee.pk,
        },
    )

    return task


@transaction.atomic
def update_task(*, actor, task_id, validated_data):
    """Allow only the current assignee to update permitted fields on an active task."""
    task = Task.objects.select_for_update().select_related("case").get(pk=task_id)

    if task.status not in Task.ACTIVE_STATUSES:
        raise ValidationError({"detail": "Completed or cancelled tasks cannot be modified."})

    if not can_update_task(actor, task):
        raise PermissionDenied("Only the current assignee can update this task.")

    allowed_fields = ("title", "description", "due_at")
    updated_fields = []
    idx = 0
    while idx < len(allowed_fields):
        field_name = allowed_fields[idx]
        if field_name in validated_data:
            setattr(task, field_name, validated_data[field_name])
            updated_fields.append(field_name)
        idx += 1

    if updated_fields:
        updated_fields.append("updated_at")
        task.save(update_fields=updated_fields)
        record_audit_event(
            actor=actor,
            action="task.updated",
            target=task,
            metadata={
                "task_id": task.pk,
                "updated_fields": [f for f in updated_fields if f != "updated_at"],
            },
        )

    return task


@transaction.atomic
def start_task(*, actor, task_id):
    """Transition an assigned task to in_progress for the current assignee."""
    task = Task.objects.select_for_update().select_related("case").get(pk=task_id)

    if task.status != Task.Status.ASSIGNED:
        raise ValidationError({"detail": "Only assigned tasks can be started."})

    if not can_start_task(actor, task):
        raise PermissionDenied("Only the eligible current assignee can start this task.")

    now = timezone.now()
    task.status = Task.Status.IN_PROGRESS
    if task.started_at is None:
        task.started_at = now
    task.save(update_fields=["status", "started_at", "updated_at"])

    record_audit_event(
        actor=actor,
        action="task.started",
        target=task,
        metadata={
            "task_id": task.pk,
            "case_id": task.case_id,
        },
    )

    return task


@transaction.atomic
def complete_task(*, actor, task_id):
    """Transition an assigned or in_progress task without open blockers to completed."""
    task = Task.objects.select_for_update().select_related("case").get(pk=task_id)

    if task.status not in (Task.Status.ASSIGNED, Task.Status.IN_PROGRESS):
        raise ValidationError({"detail": "Only assigned or in-progress tasks can be completed."})

    if task.blockers.filter(status=Blocker.Status.OPEN).exists():
        raise ValidationError({"detail": "Cannot complete a task while open blockers remain."})

    if not can_complete_task(actor, task):
        raise PermissionDenied("Only the eligible current assignee can complete this task.")

    now = timezone.now()
    if task.started_at is None:
        task.started_at = now
    task.status = Task.Status.COMPLETED
    task.completed_at = now
    task.save(update_fields=["status", "started_at", "completed_at", "updated_at"])

    record_audit_event(
        actor=actor,
        action="task.completed",
        target=task,
        metadata={
            "task_id": task.pk,
            "case_id": task.case_id,
        },
    )

    return task


@transaction.atomic
def reassign_task(*, actor, task_id, new_assignee, new_department):
    """
    Reassign an active task to a new eligible recipient while preserving
    original_assigner and any existing open blockers.
    """
    task = Task.objects.select_for_update().select_related("case").get(pk=task_id)

    if task.status not in Task.ACTIVE_STATUSES:
        raise ValidationError({"detail": "Completed or cancelled tasks cannot be reassigned."})

    if new_assignee.pk == task.current_assignee_id:
        raise ValidationError({"detail": "Task is already assigned to this user."})

    if not can_reassign_task(actor, task, new_assignee, new_department):
        raise PermissionDenied("You do not have permission to reassign this task to the selected recipient.")

    previous_assignee_id = task.current_assignee_id
    previous_department_id = task.assigned_department_id

    task.current_assignee = new_assignee
    task.assigned_department = new_department
    task.save(update_fields=["current_assignee", "assigned_department", "updated_at"])

    task.case.members.add(new_assignee)

    record_audit_event(
        actor=actor,
        action="task.reassigned",
        target=task,
        metadata={
            "task_id": task.pk,
            "case_id": task.case_id,
            "original_assigner_id": task.original_assigner_id,
            "previous_assignee_id": previous_assignee_id,
            "new_assignee_id": new_assignee.pk,
            "previous_department_id": previous_department_id,
            "new_department_id": new_department.pk,
        },
    )

    return task


@transaction.atomic
def cancel_task(*, actor, task_id):
    """Allow only the original assigner to cancel an active task."""
    task = Task.objects.select_for_update().select_related("case").get(pk=task_id)

    if task.status not in Task.ACTIVE_STATUSES:
        raise ValidationError({"detail": "Completed or cancelled tasks cannot be cancelled."})

    if not can_cancel_task(actor, task):
        raise PermissionDenied("Only the original assigner can cancel this task.")

    task.status = Task.Status.CANCELLED
    task.cancelled_at = timezone.now()
    task.save(update_fields=["status", "cancelled_at", "updated_at"])

    record_audit_event(
        actor=actor,
        action="task.cancelled",
        target=task,
        metadata={
            "task_id": task.pk,
            "case_id": task.case_id,
            "cancelled_by_id": actor.pk,
        },
    )

    return task