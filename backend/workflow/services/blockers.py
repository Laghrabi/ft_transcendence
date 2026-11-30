from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from accounts.permissions import can_report_blocker, can_resolve_blocker
from audit.services import record_audit_event
from workflow.models import Blocker, Priority, Task


@transaction.atomic
def report_blocker(
    *,
    actor,
    task_id,
    reason,
    description="",
    priority=Priority.MEDIUM,
    resolver_user=None,
    resolver_department=None,
    due_at=None,
):
    """
    Create an open Blocker on an active task, preserve the task's previous
    active status, mark the task as blocked, and log an audit event.
    """
    task = Task.objects.select_for_update().select_related("case").get(pk=task_id)

    if task.status not in Task.ACTIVE_STATUSES:
        raise ValidationError({"detail": "Blockers can only be reported on active tasks."})

    if not can_report_blocker(actor, task):
        raise PermissionDenied("Only the eligible current task assignee can report a blocker.")

    blocker = Blocker.objects.create(
        task=task,
        reason=reason,
        description=description,
        priority=priority,
        status=Blocker.Status.OPEN,
        reported_by=actor,
        resolver_user=resolver_user,
        resolver_department=resolver_department,
        due_at=due_at,
    )

    if task.status != Task.Status.BLOCKED:
        task.previous_status = task.status
        task.status = Task.Status.BLOCKED
        task.save(update_fields=["status", "previous_status", "updated_at"])

    record_audit_event(
        actor=actor,
        action="blocker.reported",
        target=blocker,
        metadata={
            "blocker_id": blocker.pk,
            "task_id": task.pk,
            "case_id": task.case_id,
            "priority": blocker.priority,
            "previous_task_status": task.previous_status,
        },
    )

    return blocker


@transaction.atomic
def resolve_blocker(*, actor, blocker_id):
    """
    Resolve an open Blocker. Restores the parent task's previous active status
    only when no other open blockers remain on that task.
    """
    blocker = Blocker.objects.select_for_update().select_related("task__case").get(pk=blocker_id)
    task = Task.objects.select_for_update().get(pk=blocker.task_id)

    if blocker.status != Blocker.Status.OPEN:
        raise ValidationError({"detail": "This blocker is already resolved."})

    if not can_resolve_blocker(actor, blocker):
        raise PermissionDenied("You do not have permission to resolve this blocker.")

    blocker.status = Blocker.Status.RESOLVED
    blocker.resolved_by = actor
    blocker.resolved_at = timezone.now()
    blocker.save(update_fields=["status", "resolved_by", "resolved_at"])

    remaining_open_blockers = task.blockers.filter(status=Blocker.Status.OPEN).exists()
    restored_status = None

    if not remaining_open_blockers and task.status == Task.Status.BLOCKED:
        restored_status = task.previous_status or Task.Status.ASSIGNED
        task.status = restored_status
        task.previous_status = None
        task.save(update_fields=["status", "previous_status", "updated_at"])

    record_audit_event(
        actor=actor,
        action="blocker.resolved",
        target=blocker,
        metadata={
            "blocker_id": blocker.pk,
            "task_id": task.pk,
            "case_id": task.case_id,
            "remaining_open_blockers": remaining_open_blockers,
            "restored_task_status": restored_status,
        },
    )

    return blocker