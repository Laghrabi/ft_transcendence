from accounts.permissions  import can_create_task 
from rest_framework.exceptions import PermissionDenied
from .models import Task, Case
from django.db import transaction
from collaboration.services.events import handle_event

@transaction.atomic
def create_task(user, data):

    case =  Case.objects.select_for_update().get(id=data["case"].id)
    if not can_create_task(user,case, data["current_assignee"], data["assigned_department"]):
        raise PermissionDenied("You cannot create this task.")
    created_task = Task.objects.create(
        case=case,
        title=data["title"],
        description=data.get("description", ""),
        current_assignee=data["current_assignee"],
        assigned_department=data["assigned_department"],
        due_at=data.get("due_at", None),
        original_assigner=user,
        status=Task.Status.ASSIGNED,
    )
    handle_event(
        event_type="task.assigned", 
        recipient=created_task.current_assignee, 
        task_id=created_task.id, 
        case_id=created_task.case_id, 
        )
    return created_task




