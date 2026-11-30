# API routing

from django.urls import path

from workflow.views import (
    BlockerResolveView,
    CaseCloseView,
    CaseDetailView,
    CaseListCreateView,
    CaseReopenView,
    TaskBlockerListCreateView,
    TaskCancelView,
    TaskCompleteView,
    TaskDetailView,
    TaskListCreateView,
    TaskReassignView,
    TaskStartView,
)

app_name = "workflow"

urlpatterns = [
    # Cases
    path("cases/", CaseListCreateView.as_view(), name="case-list-create"),
    path("cases/<int:case_id>/", CaseDetailView.as_view(), name="case-detail"),
    path("cases/<int:case_id>/close/", CaseCloseView.as_view(), name="case-close"),
    path("cases/<int:case_id>/reopen/", CaseReopenView.as_view(), name="case-reopen"),

    # Tasks
    path("tasks/", TaskListCreateView.as_view(), name="task-list-create"),
    path("tasks/<int:task_id>/", TaskDetailView.as_view(), name="task-detail"),
    path("tasks/<int:task_id>/start/", TaskStartView.as_view(), name="task-start"),
    path("tasks/<int:task_id>/complete/", TaskCompleteView.as_view(), name="task-complete"),
    path("tasks/<int:task_id>/reassign/", TaskReassignView.as_view(), name="task-reassign"),
    path("tasks/<int:task_id>/cancel/", TaskCancelView.as_view(), name="task-cancel"),

    # Blockers
    path("tasks/<int:task_id>/blockers/", TaskBlockerListCreateView.as_view(), name="task-blocker-list-create"),
    path("blockers/<int:blocker_id>/resolve/", BlockerResolveView.as_view(), name="blocker-resolve"),
]