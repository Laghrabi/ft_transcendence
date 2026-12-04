from django.urls import path
from .views import( 
        CaseListCreateAPIView, 
        CaseDetailAPIView, 
        TaskListCreateAPIView,
        CaseCloseAPIView,
        TaskStartAPIView,
        TaskCompleteAPIView,
        TaskDetailAPIView,
        TaskCancelAPIView,
        TaskReassignAPIView,
        TaskExceptionalReassignAPIView,
        TaskExceptionalCancelAPIView,
        TaskBlockerListCreateView,
        BlockerDetailView,
        BlockerResolveView,
    )

urlpatterns = [
    path("cases/",CaseListCreateAPIView.as_view(),name="case-list-create"),
    path("cases/<int:case_id>/",CaseDetailAPIView.as_view(),name="case-details"),
    path("cases/<int:case_id>/close/",CaseCloseAPIView.as_view(),name="case-close"),
    path( "tasks/", TaskListCreateAPIView.as_view(), name="task-list-create"),
    path("tasks/<int:task_id>/",TaskDetailAPIView.as_view(),name="task-detail"),
    path("tasks/<int:task_id>/start/", TaskStartAPIView.as_view(), name="task-start"),
    path("tasks/<int:task_id>/complete/",TaskCompleteAPIView.as_view(),name="task-complete"),
    path("tasks/<int:task_id>/cancel/",TaskCancelAPIView.as_view(),name="task-cancel"),
    path("tasks/<int:task_id>/reassign/",TaskReassignAPIView.as_view(),name="task-reassign"),
    path("tasks/<int:task_id>/exceptional-reassign/",TaskExceptionalReassignAPIView.as_view(),name="task-exceptional-reassign"),
    path("tasks/<int:task_id>/exceptional-cancel/",TaskExceptionalCancelAPIView.as_view(),name="task-exceptional-cancel"),
    path("tasks/<int:task_id>/blockers/",TaskBlockerListCreateView.as_view(),name="task-blocker-list-create"),
    path("blockers/<int:blocker_id>/",BlockerDetailView.as_view(),name="blocker-detail"),
    path("blockers/<int:blocker_id>/resolve/",BlockerResolveView.as_view(),name="blocker-resolve"),
]