from .notifications import create_notification

EVENT_MESSAGES = {
    "task.created": "Task {task_id} has been created.",
    "task.assigned": "Task {task_id} was assigned to you.",
    "task.started": "Task {task_id} has been started.",
    "task.completed": "Task {task_id} has been completed.",
    "task.reassigned": "Task {task_id} has been reassigned.",
    "blocker.reported": "Blocker {blocker_id} has been reported.",
    "blocker.assigned": "Blocker {blocker_id} was assigned to you.",
    "blocker.resolved": "Blocker {blocker_id} has been resolved.",
    "comment.created": "A new comment was added to case {case_id}.",
    "case.completed": "Case {case_id} has been completed.",
    "task.updated": "Task {task_id} has been updated.",
    "task.cancelled": "Task {task_id} has been cancelled.",
    "case.updated": "Case {case_id} has been updated.",
}

def handle_event(*,event_type ,recipient, task_id=None, case_id=None, blocker_id=None):

    template = EVENT_MESSAGES.get(event_type)
    if template is None:
        raise ValueError("event not found")
    message = template.format(task_id=task_id, case_id=case_id, blocker_id=blocker_id)
    return  create_notification(recipient=recipient, message=message)
        