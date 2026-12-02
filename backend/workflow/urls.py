from django.urls import path
from .views import CaseListCreateAPIView, CaseDetailAPIView, TaskListCreateAPIView

urlpatterns = [
    path("cases/",CaseListCreateAPIView.as_view(),name="case-list-create"),
    path("cases/<int:case_id>/",CaseDetailAPIView.as_view(),name="case-details"),
    path( "tasks/", TaskListCreateAPIView.as_view(), name="task-list-create"),

]