"""Advanced WebSocket tests for CareFlow collaboration notifications.

These tests do NOT depend on unfinished workflow actions.
The regular suite uses an in-memory channel layer; the test tagged 'redis'
uses the project's real configured Redis layer and an authenticated ASGI session.
TestCase uses database rollback rather than TransactionTestCase's PostgreSQL
TRUNCATE/flush, which is unsafe for the current mismatched Workflow M2M table.
The two service-delivery tests explicitly execute registered on_commit hooks.
The class-level mocks disable Channels-only connection cleanup *during these tests*,
preventing it from closing TestCase's active PostgreSQL transaction.
No application code is patched outside the tests.
"""

from unittest.mock import patch

from asgiref.sync import async_to_sync
from channels.db import database_sync_to_async
from channels.layers import get_channel_layer
from channels.testing import WebsocketCommunicator
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser
from django.test import Client, TestCase, override_settings, tag

from collaboration.consumers import NotificationConsumer
from collaboration.models import Notification
from collaboration.services.notifications import create_notification


IN_MEMORY_CHANNEL_LAYERS = {
    "default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}
}


def session_headers(user):
    """Create a real Django session cookie, as a browser would provide."""
    client = Client()
    client.force_login(user)
    session_cookie = client.cookies[settings.SESSION_COOKIE_NAME].value
    return [
        (b"origin", b"http://testserver"),
        (
            b"cookie",
            f"{settings.SESSION_COOKIE_NAME}={session_cookie}".encode(),
        ),
    ]


@override_settings(
    CHANNEL_LAYERS=IN_MEMORY_CHANNEL_LAYERS,
    ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"],
)
@patch("channels.db.close_old_connections", lambda: None)
class NotificationWebSocketTests(TestCase):
    """Consumer, group privacy, session middleware and in-memory delivery."""

    def setUp(self):
        User = get_user_model()
        self.alice = User.objects.create_user(
            email="ws.alice@example.test", name="WS Alice",
            password="test-password-123!", is_active=True,
            approval_status="approved",
        )
        self.bob = User.objects.create_user(
            email="ws.bob@example.test", name="WS Bob",
            password="test-password-123!", is_active=True,
            approval_status="approved",
        )
        self.pending = User.objects.create_user(
            email="ws.pending@example.test", name="WS Pending",
            password="test-password-123!", is_active=True,
            approval_status="pending",
        )
        self.rejected = User.objects.create_user(
            email="ws.rejected@example.test", name="WS Rejected",
            password="test-password-123!", is_active=True,
            approval_status="rejected",
        )
        self.inactive = User.objects.create_user(
            email="ws.inactive@example.test", name="WS Inactive",
            password="test-password-123!", is_active=False,
            approval_status="approved",
        )

    @staticmethod
    def direct_socket(user):
        """Isolate the consumer logic by injecting the ASGI scope user."""
        communicator = WebsocketCommunicator(
            NotificationConsumer.as_asgi(), "/ws/notifications/"
        )
        communicator.scope["user"] = user
        return communicator

    def test_approved_user_can_connect(self):
        async def scenario():
            socket = self.direct_socket(self.alice)
            connected, _ = await socket.connect()
            self.assertTrue(connected)
            await socket.disconnect()
        async_to_sync(scenario)()

    def test_anonymous_and_missing_scope_user_are_rejected(self):
        async def scenario():
            for user in (AnonymousUser(), None):
                with self.subTest(user=repr(user)):
                    socket = self.direct_socket(user)
                    connected, _ = await socket.connect()
                    self.assertFalse(connected)
                    await socket.wait()
        async_to_sync(scenario)()

    def test_pending_rejected_and_inactive_users_are_rejected(self):
        async def scenario():
            for user in (self.pending, self.rejected, self.inactive):
                with self.subTest(email=user.email):
                    socket = self.direct_socket(user)
                    connected, _ = await socket.connect()
                    self.assertFalse(connected)
                    await socket.wait()
        async_to_sync(scenario)()

    def test_notification_message_is_valid_json_with_expected_contract(self):
        async def scenario():
            socket = self.direct_socket(self.alice)
            connected, _ = await socket.connect()
            self.assertTrue(connected)
            try:
                await get_channel_layer().group_send(
                    f"user.{self.alice.pk}",
                    {"type": "notification.message", "message": "Case updated"},
                )
                payload = await socket.receive_json_from(timeout=2)
                self.assertEqual(
                    payload, {"type": "notification", "message": "Case updated"}
                )
            finally:
                await socket.disconnect()
        async_to_sync(scenario)()

    def test_two_users_receive_only_their_own_group_messages(self):
        async def scenario():
            alice_socket = self.direct_socket(self.alice)
            bob_socket = self.direct_socket(self.bob)
            a_connected, _ = await alice_socket.connect()
            b_connected, _ = await bob_socket.connect()
            self.assertTrue(a_connected and b_connected)
            try:
                layer = get_channel_layer()
                await layer.group_send(
                    f"user.{self.alice.pk}",
                    {"type": "notification.message", "message": "Alice only"},
                )
                self.assertEqual(
                    (await alice_socket.receive_json_from(timeout=2))["message"],
                    "Alice only",
                )
                self.assertTrue(await bob_socket.receive_nothing(timeout=0.1))

                await layer.group_send(
                    f"user.{self.bob.pk}",
                    {"type": "notification.message", "message": "Bob only"},
                )
                self.assertEqual(
                    (await bob_socket.receive_json_from(timeout=2))["message"],
                    "Bob only",
                )
                self.assertTrue(await alice_socket.receive_nothing(timeout=0.1))
            finally:
                await alice_socket.disconnect()
                await bob_socket.disconnect()
        async_to_sync(scenario)()

    def test_two_tabs_for_same_user_both_receive_a_notification(self):
        async def scenario():
            tab_one = self.direct_socket(self.alice)
            tab_two = self.direct_socket(self.alice)
            connected_one, _ = await tab_one.connect()
            connected_two, _ = await tab_two.connect()
            self.assertTrue(connected_one and connected_two)
            try:
                await get_channel_layer().group_send(
                    f"user.{self.alice.pk}",
                    {"type": "notification.message", "message": "Both tabs"},
                )
                self.assertEqual(
                    (await tab_one.receive_json_from(timeout=2))["message"],
                    "Both tabs",
                )
                self.assertEqual(
                    (await tab_two.receive_json_from(timeout=2))["message"],
                    "Both tabs",
                )
            finally:
                await tab_one.disconnect()
                await tab_two.disconnect()
        async_to_sync(scenario)()

    def test_disconnected_tab_is_removed_but_other_tab_keeps_working(self):
        async def scenario():
            first = self.direct_socket(self.alice)
            second = self.direct_socket(self.alice)
            self.assertTrue((await first.connect())[0])
            self.assertTrue((await second.connect())[0])
            await first.disconnect()
            try:
                await get_channel_layer().group_send(
                    f"user.{self.alice.pk}",
                    {"type": "notification.message", "message": "Still connected"},
                )
                self.assertEqual(
                    (await second.receive_json_from(timeout=2))["message"],
                    "Still connected",
                )
            finally:
                await second.disconnect()
        async_to_sync(scenario)()

    def test_client_cannot_broadcast_by_sending_a_fake_notification(self):
        async def scenario():
            alice_socket = self.direct_socket(self.alice)
            bob_socket = self.direct_socket(self.bob)
            self.assertTrue((await alice_socket.connect())[0])
            self.assertTrue((await bob_socket.connect())[0])
            try:
                await alice_socket.send_json_to(
                    {"type": "notification.message", "message": "Forged alert"}
                )
                self.assertTrue(await alice_socket.receive_nothing(timeout=0.1))
                self.assertTrue(await bob_socket.receive_nothing(timeout=0.1))
            finally:
                await alice_socket.disconnect()
                await bob_socket.disconnect()
        async_to_sync(scenario)()

    def test_real_notification_service_reaches_socket_after_database_commit(self):
        async def scenario():
            alice_socket = self.direct_socket(self.alice)
            bob_socket = self.direct_socket(self.bob)
            self.assertTrue((await alice_socket.connect())[0])
            self.assertTrue((await bob_socket.connect())[0])
            try:
                def create_and_broadcast():
                    # TestCase rolls back its outer transaction. Explicitly execute
                    # the service's on_commit callback while the socket is open.
                    with self.captureOnCommitCallbacks(execute=True):
                        return create_notification(
                            recipient=self.alice, message="Persisted and delivered"
                        )

                notification = await database_sync_to_async(create_and_broadcast)()
                payload = await alice_socket.receive_json_from(timeout=2)
                self.assertEqual(
                    payload, {"type": "notification", "message": notification.message}
                )
                self.assertTrue(await bob_socket.receive_nothing(timeout=0.1))
                stored = await database_sync_to_async(Notification.objects.get)(
                    pk=notification.pk
                )
                self.assertFalse(stored.is_read)
                self.assertEqual(stored.recipient_id, self.alice.pk)
            finally:
                await alice_socket.disconnect()
                await bob_socket.disconnect()
        async_to_sync(scenario)()

    def test_full_asgi_route_accepts_authenticated_approved_session(self):
        from config.asgi import application
        headers = session_headers(self.alice)

        async def scenario():
            socket = WebsocketCommunicator(
                application, "/ws/notifications/", headers=headers
            )
            connected, _ = await socket.connect()
            self.assertTrue(connected)
            try:
                await get_channel_layer().group_send(
                    f"user.{self.alice.pk}",
                    {"type": "notification.message", "message": "Session works"},
                )
                self.assertEqual(
                    (await socket.receive_json_from(timeout=2))["message"],
                    "Session works",
                )
            finally:
                await socket.disconnect()
        async_to_sync(scenario)()

    def test_full_asgi_route_rejects_missing_session(self):
        from config.asgi import application

        async def scenario():
            socket = WebsocketCommunicator(
                application,
                "/ws/notifications/",
                headers=[(b"origin", b"http://testserver")],
            )
            connected, _ = await socket.connect()
            self.assertFalse(connected)
            await socket.wait()
        async_to_sync(scenario)()

    def test_full_asgi_route_rejects_pending_session(self):
        from config.asgi import application
        headers = session_headers(self.pending)

        async def scenario():
            socket = WebsocketCommunicator(
                application, "/ws/notifications/", headers=headers
            )
            connected, _ = await socket.connect()
            self.assertFalse(connected)
            await socket.wait()
        async_to_sync(scenario)()

    def test_full_asgi_route_rejects_untrusted_origin(self):
        from config.asgi import application
        headers = [
            (b"origin", b"https://untrusted.example"),
            session_headers(self.alice)[1],
        ]

        async def scenario():
            socket = WebsocketCommunicator(
                application, "/ws/notifications/", headers=headers
            )
            connected, _ = await socket.connect()
            self.assertFalse(connected)
            await socket.wait()
        async_to_sync(scenario)()


@tag("redis")
@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
@patch("channels.db.close_old_connections", lambda: None)
class RedisNotificationWebSocketIntegrationTests(TestCase):
    """Optional: real Redis + real Django session + real notification service."""

    def test_actual_redis_delivery_over_authenticated_asgi_connection(self):
        from config.asgi import application

        User = get_user_model()
        alice = User.objects.create_user(
            email="ws.redis.alice@example.test", name="Redis Alice",
            password="test-password-123!", is_active=True,
            approval_status="approved",
        )
        bob = User.objects.create_user(
            email="ws.redis.bob@example.test", name="Redis Bob",
            password="test-password-123!", is_active=True,
            approval_status="approved",
        )
        alice_headers = session_headers(alice)
        bob_headers = session_headers(bob)

        async def scenario():
            alice_socket = WebsocketCommunicator(
                application, "/ws/notifications/", headers=alice_headers
            )
            bob_socket = WebsocketCommunicator(
                application, "/ws/notifications/", headers=bob_headers
            )
            self.assertTrue((await alice_socket.connect(timeout=5))[0])
            self.assertTrue((await bob_socket.connect(timeout=5))[0])
            try:
                def create_and_broadcast():
                    # Deliver after the simulated commit; TestCase itself never
                    # commits the surrounding test transaction.
                    with self.captureOnCommitCallbacks(execute=True):
                        return create_notification(
                            recipient=alice, message="Real Redis delivery"
                        )

                notification = await database_sync_to_async(create_and_broadcast)()
                payload = await alice_socket.receive_json_from(timeout=5)
                self.assertEqual(
                    payload, {"type": "notification", "message": notification.message}
                )
                self.assertTrue(await bob_socket.receive_nothing(timeout=0.3))
                self.assertTrue(
                    await database_sync_to_async(
                        Notification.objects.filter(pk=notification.pk).exists
                    )()
                )
            finally:
                await alice_socket.disconnect()
                await bob_socket.disconnect()
        async_to_sync(scenario)()
