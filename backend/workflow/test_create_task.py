from datetime import date, timedelta
from unittest.mock import patch

from django.test import TestCase
from django.contrib.auth import get_user_model
from django.utils import timezone

from rest_framework.exceptions import PermissionDenied

from organizations.models import Department, DepartmentMembership, Role
from collaboration.models import Notification

from .models import Case, Task
from .services import create_task


class CreateTaskTests(TestCase):

    def setUp(self):
        User = get_user_model()

        # Create departments
        self.department = Department.objects.create(
            name="Cardiology"
        )

        self.other_department = Department.objects.create(
            name="Radiology"
        )

        # Get or create role
        self.role, _ = Role.objects.get_or_create(
            name="Doctor"
        )

        # Create the original assigner
        self.user = User.objects.create_user(
            email="doctor@example.com",
            name="Doctor",
            password="TestPassword123!",
            is_active=True,
            approval_status="approved",
        )

        # Create the assignee
        self.assignee = User.objects.create_user(
            email="assignee@example.com",
            name="Assignee",
            password="TestPassword123!",
            is_active=True,
            approval_status="approved",
        )

        # Assign users to departments
        DepartmentMembership.objects.create(
            user=self.user,
            department=self.department,
            role=self.role,
        )

        DepartmentMembership.objects.create(
            user=self.assignee,
            department=self.other_department,
            role=self.role,
        )

        # Create an open case
        self.case = Case.objects.create(
            patient_full_name="Test Patient",
            date_of_birth=date(2000, 1, 1),
            cni="TEST123",
            gender="female",
            title="Medical check",
            lead_department=self.department,
            created_by=self.user,
        )

        # Valid task data
        self.data = {
            "case": self.case,
            "title": "Blood test",
            "description": "Collect blood sample",
            "assigned_department": self.other_department,
            "current_assignee": self.assignee,
            "due_at": timezone.now() + timedelta(days=1),
        }

    # Test 1: Successful task creation
    def test_create_task_success(self):
        task = create_task(self.user, self.data)

        self.assertTrue(
            Task.objects.filter(id=task.id).exists()
        )

        self.assertEqual(task.case, self.case)
        self.assertEqual(task.title, self.data["title"])
        self.assertEqual(task.description, self.data["description"])
        self.assertEqual(task.original_assigner, self.user)
        self.assertEqual(task.current_assignee, self.assignee)
        self.assertEqual(task.assigned_department, self.other_department)
        self.assertEqual(task.status, Task.Status.ASSIGNED)
        self.assertEqual(task.due_at, self.data["due_at"])

    # Test 2: Unauthorized user
    def test_unauthorized_user(self):
        with self.assertRaises(PermissionDenied):
            create_task(self.assignee, self.data)

        self.assertEqual(Task.objects.count(), 0)
        self.assertEqual(Notification.objects.count(), 0)

    # Test 3: Closed case
    def test_create_task_in_closed_case(self):
        Case.objects.filter(id=self.case.id).update(
            status=Case.Status.CLOSED
        )

        with self.assertRaises(PermissionDenied):
            create_task(self.user, self.data)

        self.assertEqual(Task.objects.count(), 0)

    # Test 4: Inactive assignee
    def test_inactive_assignee(self):
        self.assignee.is_active = False
        self.assignee.save()

        with self.assertRaises(PermissionDenied):
            create_task(self.user, self.data)

        self.assertEqual(Task.objects.count(), 0)

    # Test 5: Assignee belongs to the wrong department
    def test_wrong_department(self):
        self.data["assigned_department"] = self.department

        with self.assertRaises(PermissionDenied):
            create_task(self.user, self.data)

        self.assertEqual(Task.objects.count(), 0)

    # Test 6: Department does not accept new tasks
    def test_department_not_accepting_tasks(self):
        self.other_department.accepts_new_tasks = False
        self.other_department.save()

        with self.assertRaises(PermissionDenied):
            create_task(self.user, self.data)

        self.assertEqual(Task.objects.count(), 0)

    # Test 7: Missing optional fields
    def test_create_without_optional_fields(self):
        self.data.pop("description")
        self.data.pop("due_at")

        task = create_task(self.user, self.data)

        self.assertEqual(task.description, "")
        self.assertIsNone(task.due_at)

    # Test 8: Notification creation
    def test_task_notification(self):
        task = create_task(self.user, self.data)

        self.assertEqual(Notification.objects.count(), 1)

        notification = Notification.objects.get(
            recipient=self.assignee
        )

        self.assertEqual(
            notification.message,
            f"Task {task.id} was assigned to you."
        )

        self.assertFalse(notification.is_read)

    # Test 9: Transaction rollback
    def test_transaction_rollback(self):
        with patch(
            "workflow.services.handle_event",
            side_effect=RuntimeError("Notification failed"),
        ):
            with self.assertRaises(RuntimeError):
                create_task(self.user, self.data)

        self.assertEqual(Task.objects.count(), 0)
        self.assertEqual(Notification.objects.count(), 0)