from django.urls import path
from .views import CaseListCreateAPIView, CaseDetailAPIView

urlpatterns = [
    path("cases/",CaseListCreateAPIView.as_view(),name="case-list-create"),
    path("cases/<int:case_id>/",CaseDetailAPIView.as_view(),name="case-details"),

]