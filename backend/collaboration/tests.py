"""Small collaboration regressions not duplicated in dedicated test modules.

Comments, Notification API/service and WebSockets have their own test_*.py files.
The old TransactionTestCase WebSocket tests have been retired because they used
PostgreSQL table flushing incompatible with the current Workflow migration state.
"""

from django.contrib.auth import get_user_model
from django.db import transaction
from django.test import TestCase

from collaboration.models import Notification
from collaboration.services.events import handle_event
from collaboration.services.notifications import create_notification


class EventHandlerTests(TestCase):
    def test_create_notification(self):
        User = get_user_model()
        user = User.objects.create_user(
            email="mam@example.com",
            name="mam",
            password="test_password_123!",
            is_active=True,
            approval_status="approved",
        )

        with self.assertRaises(ValueError):
            handle_event(event_type="gt", recipient=user, task_id=1)

        self.assertEqual(Notification.objects.count(), 0)

        notification = handle_event(
            event_type="case.completed", recipient=user, case_id=1
        )
        self.assertEqual(notification.recipient, user)
        self.assertEqual(Notification.objects.count(), 1)
        self.assertIn("1", notification.message)


class NotificationRollbackTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.sara = User.objects.create_user(
            email="salma@example.com",
            name="Salma",
            password="test_password_123!",
            is_active=True,
            approval_status="approved",
        )

    def test_rollback_does_not_broadcast(self):
        message = "ROLLBACK_TEST_001"

        with self.captureOnCommitCallbacks(execute=True) as callbacks:
            with self.assertRaises(ValueError):
                with transaction.atomic():
                    create_notification(recipient=self.sara, message=message)
                    raise ValueError("Simulate database failure")

        self.assertFalse(Notification.objects.filter(message=message).exists())
        self.assertEqual(len(callbacks), 0)
