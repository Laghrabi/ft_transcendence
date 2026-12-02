from datetime import date, timedelta
from unittest.mock import patch

from django.test import TestCase
from django.contrib.auth import get_user_model
from django.utils import timezone

from rest_framework.exceptions import PermissionDenied

from organizations.models import Department, DepartmentMembership, Role
from collaboration.models import Notification

from .models import Case, Task
from .services import create_case


class CreateCaseTests(TestCase):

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

        # Create the case creator
        self.user = User.objects.create_user(
            email="doctor@example.com",
            name="Doctor",
            password="TestPassword123!",
            is_active=True,
            approval_status="approved",
        )

        # Create the first task assignee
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

        # Valid case data with first task
        self.data = {
            "patient_full_name": "Test Patient",
            "date_of_birth": date(2000, 1, 1),
            "cni": "TEST123",
            "gender": "female",
            "title": "Medical check",
            "initial_note": "Patient needs examination",
            "priority": "high",
            "lead_department": self.department,
            "first_task": {
                "title": "Blood test",
                "description": "Collect blood sample",
                "assigned_department": self.other_department,
                "current_assignee": self.assignee,
                "due_at": timezone.now() + timedelta(days=1),
            },
        }

    # Test 1: Successful case and first task creation
    def test_create_case_success(self):
        case = create_case(self.user, self.data)

        self.assertEqual(Case.objects.count(), 1)
        self.assertEqual(Task.objects.count(), 1)

        self.assertEqual(
            case.patient_full_name,
            self.data["patient_full_name"]
        )

        self.assertEqual(
            case.date_of_birth,
            self.data["date_of_birth"]
        )

        self.assertEqual(case.cni, self.data["cni"])
        self.assertEqual(case.gender, self.data["gender"])
        self.assertEqual(case.title, self.data["title"])
        self.assertEqual(case.initial_note, self.data["initial_note"])
        self.assertEqual(case.priority, self.data["priority"])
        self.assertEqual(case.created_by, self.user)
        self.assertEqual(case.lead_department, self.department)
        self.assertEqual(case.status, Case.Status.OPEN)

        task = case.tasks.get()

        self.assertEqual(task.case, case)
        self.assertEqual(task.title, "Blood test")
        self.assertEqual(task.original_assigner, self.user)
        self.assertEqual(task.current_assignee, self.assignee)
        self.assertEqual(task.assigned_department, self.other_department)
        self.assertEqual(task.status, Task.Status.ASSIGNED)

    # Test 2: Unauthorized case creator
    def test_unauthorized_case_creation(self):
        with self.assertRaises(PermissionDenied):
            create_case(self.assignee, self.data)

        self.assertEqual(Case.objects.count(), 0)
        self.assertEqual(Task.objects.count(), 0)
        self.assertEqual(Notification.objects.count(), 0)

    # Test 3: Invalid first task assignee
    def test_first_task_failure_rolls_back_case(self):
        self.assignee.is_active = False
        self.assignee.save()

        with self.assertRaises(PermissionDenied):
            create_case(self.user, self.data)

        self.assertEqual(Case.objects.count(), 0)
        self.assertEqual(Task.objects.count(), 0)
        self.assertEqual(Notification.objects.count(), 0)

    # Test 4: Missing optional fields
    def test_create_case_with_default_values(self):
        self.data.pop("initial_note")
        self.data.pop("priority")

        self.data["first_task"].pop("description")
        self.data["first_task"].pop("due_at")

        case = create_case(self.user, self.data)
        task = case.tasks.get()

        self.assertEqual(case.initial_note, "")
        self.assertEqual(case.priority, "medium")
        self.assertEqual(case.status, Case.Status.OPEN)

        self.assertEqual(task.description, "")
        self.assertIsNone(task.due_at)

    # Test 5: Notification for the first task
    def test_first_task_notification(self):
        case = create_case(self.user, self.data)
        task = case.tasks.get()

        self.assertEqual(Notification.objects.count(), 1)

        notification = Notification.objects.get(
            recipient=self.assignee
        )

        self.assertEqual(
            notification.message,
            f"Task {task.id} was assigned to you."
        )

        self.assertFalse(notification.is_read)

    # Test 6: Notification failure rolls back everything
    def test_notification_failure_rollback(self):
        with patch(
            "workflow.services.handle_event",
            side_effect=RuntimeError("Notification failed"),
        ):
            with self.assertRaises(RuntimeError):
                create_case(self.user, self.data)

        self.assertEqual(Case.objects.count(), 0)
        self.assertEqual(Task.objects.count(), 0)
        self.assertEqual(Notification.objects.count(), 0)

    # Test 7: Original data remains unchanged
    def test_original_data_not_modified(self):
        original_task_data = self.data["first_task"].copy()

        create_case(self.user, self.data)

        self.assertIn("first_task", self.data)

        self.assertEqual(
            self.data["first_task"],
            original_task_data
        )

        self.assertNotIn("case", self.data["first_task"])