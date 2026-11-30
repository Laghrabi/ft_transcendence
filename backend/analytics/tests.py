from rest_framework.test import APITestCase
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase
from .csv_utils import summary_to_csv
from datetime import timedelta
from django.utils import timezone
from workflow.models import Case, Task
from organizations.models import Department, DepartmentMembership, Role


class AnalyticsAPITests(APITestCase):

    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_superuser(
            email="salma@example.com",
            name="Salma",
            password="test_password_123!",
            is_active=True
        )

        self.client.force_authenticate(user=self.user)

    def test_valid_date_range(self):
        response = self.client.get(
            "/api/analytics/summary/",
            {
                "start_date": "2026-11-01",
                "end_date": "2026-12-15"
            }
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("total_cases", response.data)
        self.assertIn("closed_cases", response.data)


class CSVExportTests(SimpleTestCase):
    def test_summary_to_csv(self):
        summary = {
            "total_cases": 7,
            "completed_cases": 3
        }

        response = summary_to_csv(summary)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "text/csv")

        csv_text = response.content.decode("utf-8")

        self.assertIn("metric,value", csv_text)
        self.assertIn("total_cases,7", csv_text)
        self.assertIn("completed_cases,3", csv_text)


class AnalyticsExportAPITests(APITestCase):

    def setUp(self):
        User = get_user_model()

        self.user = User.objects.create_superuser(
            email="analytic@example.com",
            name="analytic",
            password="test_password_123!",
            is_active=True
        )

        self.client.force_authenticate(user=self.user)
        self.url = "/api/analytics/export/"

    def test_export_without_dates(self):
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertIn("text/csv", response["Content-Type"])
        self.assertIn("metric,value", response.content.decode("utf-8"))

    def test_export_with_valid_dates(self):
        response = self.client.get(
            self.url,
            {
                "start_date": "2026-11-01",
                "end_date": "2026-11-15"
            }
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("text/csv", response["Content-Type"])
        self.assertIn("metric,value", response.content.decode("utf-8"))

    def test_export_with_invalid_date(self):
        response = self.client.get(
            self.url,
            {"start_date": "hello"}
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("start_date", response.data)

    def test_export_with_reversed_dates(self):
        response = self.client.get(
            self.url,
            {
                "start_date": "2026-11-20",
                "end_date": "2026-11-01"
            }
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("end_date", response.data)

    def test_export_requires_authentication(self):
        self.client.force_authenticate(user=None)

        response = self.client.get(self.url)

        self.assertIn(response.status_code, [401, 403])





class CasesOverviewAPITests(APITestCase):

    def setUp(self):
        User = get_user_model()

        self.admin = User.objects.create_superuser(
            email="admin@example.com",
            name="Admin",
            password="test_password_123!"
        )

        self.doctor = User.objects.create_user(
            email="doctor@example.com",
            name="Doctor",
            password="test_password_123!",
            is_active=True,
            approval_status="approved"
        )

        self.emergency = Department.objects.create(
            name="Emergency"
        )

        self.pharmacy = Department.objects.create(
            name="Pharmacy"
        )

        doctor_role, _ = Role.objects.get_or_create(
            name="Doctor"
        )

        DepartmentMembership.objects.create(
            user=self.doctor,
            department=self.emergency,
            role=doctor_role
        )

        self.url = "/api/analytics/cases-overview/"

        self.client.force_authenticate(user=self.admin)

    def create_case(self, department, status=Case.Status.OPEN):

        return Case.objects.create(
            title="Test Case",
            case_type="discharge",
            lead_department=department,
            created_by=self.admin,
            status=status
        )

    def create_task(self, case, status):

        return Task.objects.create(
            title="Test Task",
            case=case,
            status=status,
            assigned_department=case.lead_department,
            original_assigner=self.admin,
            current_assignee=self.doctor
        )

    def test_hospital_cases_overview(self):

        blocked_case = self.create_case(self.emergency)

        self.create_task(blocked_case, Task.Status.BLOCKED)
        self.create_task(blocked_case, Task.Status.BLOCKED)

        self.create_case(self.pharmacy)

        self.create_case(
            self.emergency,
            Case.Status.CLOSED
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data, {
            "cases_created_today": 3,
            "open_cases": 2,
            "blocked_cases": 1,
            "closed_cases": 1
        })

    def test_department_cases_overview(self):

        emergency_case = self.create_case(self.emergency)

        self.create_task(
            emergency_case,
            Task.Status.BLOCKED
        )

        self.create_case(self.pharmacy)

        self.create_case(
            self.pharmacy,
            Case.Status.CLOSED
        )

        self.client.force_authenticate(user=self.doctor)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data, {
            "cases_created_today": 1,
            "open_cases": 1,
            "blocked_cases": 1,
            "closed_cases": 0
        })

    def test_cases_created_today(self):

        old_case = self.create_case(self.emergency)

        Case.objects.filter(id=old_case.id).update(
            created_at=timezone.now() - timedelta(days=1)
        )

        self.create_case(self.emergency)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data, {
            "cases_created_today": 1,
            "open_cases": 2,
            "blocked_cases": 0,
            "closed_cases": 0
        })

    def test_requires_authentication(self):

        self.client.force_authenticate(user=None)

        response = self.client.get(self.url)

        self.assertIn(response.status_code, [401, 403])

    def test_unapproved_user_cannot_view_overview(self):

        self.doctor.approval_status = "pending"
        self.doctor.save()

        self.client.force_authenticate(user=self.doctor)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 403)

    def test_inactive_user_cannot_view_overview(self):

        self.doctor.is_active = False
        self.doctor.save()

        self.client.force_authenticate(user=self.doctor)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 403)

    def test_empty_cases_overview(self):

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data, {
            "cases_created_today": 0,
            "open_cases": 0,
            "blocked_cases": 0,
            "closed_cases": 0
        })

    def test_closed_case_is_not_counted_as_blocked(self):

        closed_case = self.create_case(
            self.emergency,
            Case.Status.CLOSED
        )

        self.create_task(
            closed_case,
            Task.Status.BLOCKED
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data, {
            "cases_created_today": 1,
            "open_cases": 0,
            "blocked_cases": 0,
            "closed_cases": 1
        })

    def test_user_without_department(self):

        User = get_user_model()

        user = User.objects.create_user(
            email="staff@example.com",
            name="Staff",
            password="test_password_123!",
            is_active=True,
            approval_status="approved"
        )

        self.create_case(self.emergency)
        self.create_case(self.pharmacy)

        self.client.force_authenticate(user=user)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data, {
            "cases_created_today": 0,
            "open_cases": 0,
            "blocked_cases": 0,
            "closed_cases": 0
        })




class TasksOverviewAPITests(APITestCase):

    def setUp(self):
        User = get_user_model()

        self.user = User.objects.create_user(
            email="task-user@example.com",
            name="Task User",
            password="test_password_123!",
            is_active=True,
            approval_status="approved"
        )

        self.other_user = User.objects.create_user(
            email="other-user@example.com",
            name="Other User",
            password="test_password_123!",
            is_active=True,
            approval_status="approved"
        )

        self.emergency = Department.objects.create(
            name="Emergency"
        )

        self.pharmacy = Department.objects.create(
            name="Pharmacy"
        )

        self.case = Case.objects.create(
            title="Test Case",
            case_type="discharge",
            lead_department=self.emergency,
            created_by=self.other_user
        )

        self.now = timezone.now()
        self.yesterday = self.now - timedelta(days=1)
        self.tomorrow = self.now + timedelta(days=1)

        self.url = "/api/analytics/my-tasks-overview/"

        self.client.force_authenticate(user=self.user)

    def create_task(
        self,
        status=Task.Status.ASSIGNED,
        assignee=None,
        department=None,
        due_at=None,
        completed_at=None,
        original_assigner=None
    ):

        return Task.objects.create(
            title="Test Task",
            case=self.case,
            status=status,
            assigned_department=department or self.emergency,
            original_assigner=original_assigner or self.other_user,
            current_assignee=assignee or self.user,
            due_at=due_at,
            completed_at=completed_at
        )

    def test_my_tasks_overview(self):

        self.create_task(
            status=Task.Status.ASSIGNED,
            due_at=self.now
        )

        self.create_task(
            status=Task.Status.IN_PROGRESS,
            due_at=self.now
        )

        self.create_task(
            status=Task.Status.BLOCKED,
            due_at=self.now
        )

        self.create_task(
            status=Task.Status.COMPLETED,
            completed_at=self.now
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data, {
            "due_today": 3,
            "in_progress": 1,
            "blocked_tasks": 1,
            "completed_today": 1
        })

    def test_due_today_only_counts_active_tasks(self):

        self.create_task(
            status=Task.Status.ASSIGNED,
            due_at=self.now
        )

        self.create_task(
            status=Task.Status.COMPLETED,
            due_at=self.now,
            completed_at=self.now
        )

        self.create_task(
            status=Task.Status.CANCELLED,
            due_at=self.now
        )

        self.create_task(
            status=Task.Status.ASSIGNED,
            due_at=self.tomorrow
        )

        self.create_task(
            status=Task.Status.ASSIGNED,
            due_at=self.yesterday
        )

        self.create_task(
            status=Task.Status.ASSIGNED,
            due_at=None
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["due_today"], 1)

    def test_completed_today(self):

        self.create_task(
            status=Task.Status.COMPLETED,
            completed_at=self.now
        )

        self.create_task(
            status=Task.Status.COMPLETED,
            completed_at=self.yesterday
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["completed_today"], 1)

    def test_only_current_assignee_tasks_are_counted(self):

        self.create_task(
            status=Task.Status.ASSIGNED,
            due_at=self.now
        )

        self.create_task(
            status=Task.Status.IN_PROGRESS,
            assignee=self.other_user,
            original_assigner=self.user,
            due_at=self.now
        )

        self.create_task(
            status=Task.Status.BLOCKED,
            assignee=self.other_user,
            due_at=self.now
        )

        self.create_task(
            status=Task.Status.COMPLETED,
            assignee=self.other_user,
            completed_at=self.now
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data, {
            "due_today": 1,
            "in_progress": 0,
            "blocked_tasks": 0,
            "completed_today": 0
        })

    def test_tasks_from_different_departments(self):

        self.create_task(
            status=Task.Status.IN_PROGRESS,
            department=self.emergency,
            due_at=self.now
        )

        self.create_task(
            status=Task.Status.BLOCKED,
            department=self.pharmacy,
            due_at=self.tomorrow
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data, {
            "due_today": 1,
            "in_progress": 1,
            "blocked_tasks": 1,
            "completed_today": 0
        })

    def test_empty_tasks_overview(self):

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data, {
            "due_today": 0,
            "in_progress": 0,
            "blocked_tasks": 0,
            "completed_today": 0
        })

    def test_requires_authentication(self):

        self.client.force_authenticate(user=None)

        response = self.client.get(self.url)

        self.assertIn(response.status_code, [401, 403])

    def test_unapproved_user_cannot_view_overview(self):

        self.user.approval_status = "pending"
        self.user.save()

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 403)

    def test_inactive_user_cannot_view_overview(self):

        self.user.is_active = False
        self.user.save()

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 403)