from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from collaboration.models import Comment
from organizations.models import Department
from workflow.models import Case


class CommentAPITests(APITestCase):
    """
    Advanced Comments API tests:
    - CRUD behavior
    - Authentication and authorization
    - Validation
    - Case isolation
    - Field spoofing
    - Data integrity
    """

    @classmethod
    def setUpTestData(cls):
        User = get_user_model()

        # Approved doctor
        cls.doctor = User.objects.create_user(
            email="comments.doctor@example.test",
            name="Comments Doctor",
            password="test-password-123!",
            is_active=True,
            approval_status="approved",
        )

        # Another approved doctor
        cls.other_doctor = User.objects.create_user(
            email="comments.other@example.test",
            name="Other Doctor",
            password="test-password-123!",
            is_active=True,
            approval_status="approved",
        )

        # Users who must NOT access comments
        cls.pending_user = User.objects.create_user(
            email="comments.pending@example.test",
            name="Pending User",
            password="test-password-123!",
            is_active=True,
            approval_status="pending",
        )

        cls.rejected_user = User.objects.create_user(
            email="comments.rejected@example.test",
            name="Rejected User",
            password="test-password-123!",
            is_active=True,
            approval_status="rejected",
        )

        cls.inactive_user = User.objects.create_user(
            email="comments.inactive@example.test",
            name="Inactive User",
            password="test-password-123!",
            is_active=False,
            approval_status="approved",
        )

        # Two independent departments
        cls.emergency = Department.objects.create(
            name="Comments Emergency"
        )

        cls.radiology = Department.objects.create(
            name="Comments Radiology"
        )

        # Two independent cases
        cls.case = Case.objects.create(
            title="Comments test case A",
            case_type="consultation",
            lead_department=cls.emergency,
            created_by=cls.doctor,
        )

        cls.other_case = Case.objects.create(
            title="Comments test case B",
            case_type="consultation",
            lead_department=cls.radiology,
            created_by=cls.other_doctor,
        )

        cls.url = reverse(
            "case-comments",
            kwargs={"case_id": cls.case.pk}
        )

        cls.other_url = reverse(
            "case-comments",
            kwargs={"case_id": cls.other_case.pk}
        )

    def setUp(self):
        self.client.force_authenticate(user=self.doctor)

    # --------------------------------------------------
    # TEST 1: Complete comment creation
    # --------------------------------------------------

    def test_create_saves_author_case_content_and_timestamp(self):
        response = self.client.post(
            self.url,
            {"content": "Patient is ready"},
            format="json"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED
        )

        self.assertEqual(Comment.objects.count(), 1)

        comment = Comment.objects.get(
            pk=response.data["id"]
        )

        self.assertEqual(comment.author_id, self.doctor.pk)
        self.assertEqual(comment.case_id, self.case.pk)
        self.assertEqual(comment.content, "Patient is ready")
        self.assertIsNotNone(comment.created_at)

        self.assertEqual(
            response.data["author"],
            self.doctor.pk
        )

        self.assertEqual(
            response.data["case"],
            self.case.pk
        )

    # --------------------------------------------------
    # TEST 2: Empty comment list
    # --------------------------------------------------

    def test_get_returns_empty_list_when_no_comments_exist(self):
        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(
            response.data,
            {"comments": []}
        )

    # --------------------------------------------------
    # TEST 3: Heavy case isolation test
    # --------------------------------------------------

    def test_get_isolates_cases_even_with_many_comments(self):
        inside = [
            Comment.objects.create(
                case=self.case,
                author=self.doctor,
                content=f"Inside {number}",
            )
            for number in range(25)
        ]

        for number in range(5):
            Comment.objects.create(
                case=self.other_case,
                author=self.other_doctor,
                content=f"Outside {number}",
            )

        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        returned = response.data["comments"]

        self.assertEqual(len(returned), 25)

        self.assertEqual(
            {item["id"] for item in returned},
            {comment.pk for comment in inside},
        )

        self.assertTrue(
            all(
                item["case"] == self.case.pk
                for item in returned
            )
        )

    # --------------------------------------------------
    # TEST 4: Other case URL returns correct data
    # --------------------------------------------------

    def test_other_case_url_returns_only_its_own_comments(self):
        Comment.objects.create(
            case=self.case,
            author=self.doctor,
            content="Emergency note"
        )

        other = Comment.objects.create(
            case=self.other_case,
            author=self.other_doctor,
            content="Radiology note"
        )

        response = self.client.get(self.other_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(
            len(response.data["comments"]),
            1
        )

        self.assertEqual(
            response.data["comments"][0]["id"],
            other.pk
        )

    # --------------------------------------------------
    # TEST 5: Invalid content variations
    # --------------------------------------------------

    def test_rejects_missing_empty_blank_and_null_content(self):
        invalid_payloads = (
            {},
            {"content": ""},
            {"content": "  \n\t   "},
            {"content": None},
        )

        for payload in invalid_payloads:
            with self.subTest(payload=payload):
                response = self.client.post(
                    self.url,
                    payload,
                    format="json"
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST
                )

                self.assertEqual(
                    Comment.objects.count(),
                    0
                )

    # --------------------------------------------------
    # TEST 6: Exact length boundary
    # --------------------------------------------------

    def test_exactly_200_characters_allowed_but_201_rejected(self):
        good_response = self.client.post(
            self.url,
            {"content": "A" * 200},
            format="json"
        )

        self.assertEqual(
            good_response.status_code,
            status.HTTP_201_CREATED
        )

        self.assertEqual(
            len(Comment.objects.get().content),
            200
        )

        bad_response = self.client.post(
            self.url,
            {"content": "A" * 201},
            format="json"
        )

        self.assertEqual(
            bad_response.status_code,
            status.HTTP_400_BAD_REQUEST
        )

        self.assertEqual(
            Comment.objects.count(),
            1
        )

    # --------------------------------------------------
    # TEST 7: Whitespace trimming
    # --------------------------------------------------

    def test_comment_whitespace_is_trimmed_before_saving(self):
        response = self.client.post(
            self.url,
            {"content": "  Ready for transfer  "},
            format="json"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED
        )

        self.assertEqual(
            Comment.objects.get().content,
            "Ready for transfer"
        )

    # --------------------------------------------------
    # TEST 8: Protection against field spoofing
    # --------------------------------------------------

    def test_client_cannot_spoof_author_case_or_read_only_fields(self):
        response = self.client.post(
            self.url,
            {
                "content": "Protected fields",
                "author": self.other_doctor.pk,
                "case": self.other_case.pk,
                "id": 987654,
                "created_at": "2000-01-01T00:00:00Z",
            },
            format="json"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED
        )

        saved = Comment.objects.get(
            pk=response.data["id"]
        )

        self.assertEqual(
            saved.author_id,
            self.doctor.pk
        )

        self.assertEqual(
            saved.case_id,
            self.case.pk
        )

        self.assertNotEqual(saved.pk, 987654)
        self.assertNotEqual(saved.created_at.year, 2000)

    # --------------------------------------------------
    # TEST 9: Closed case behavior
    # --------------------------------------------------

    def test_closed_case_can_be_read_but_cannot_receive_comments(self):
        existing = Comment.objects.create(
            case=self.case,
            author=self.doctor,
            content="Existing history"
        )

        self.case.status = Case.Status.CLOSED
        self.case.save(update_fields=["status"])

        read = self.client.get(self.url)

        write = self.client.post(
            self.url,
            {"content": "Late update"},
            format="json"
        )

        self.assertEqual(
            read.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(
            read.data["comments"][0]["id"],
            existing.pk
        )

        self.assertEqual(
            write.status_code,
            status.HTTP_403_FORBIDDEN
        )

        self.assertEqual(Comment.objects.count(), 1)

    # --------------------------------------------------
    # TEST 10: Nonexistent case
    # --------------------------------------------------

    def test_missing_case_returns_404_for_get_and_post(self):
        missing_id = max(
            self.case.pk,
            self.other_case.pk
        ) + 100000

        self.assertFalse(
            Case.objects.filter(pk=missing_id).exists()
        )

        url = reverse(
            "case-comments",
            kwargs={"case_id": missing_id}
        )

        self.assertEqual(
            self.client.get(url).status_code,
            status.HTTP_404_NOT_FOUND
        )

        self.assertEqual(
            self.client.post(
                url,
                {"content": "Test"},
                format="json"
            ).status_code,
            status.HTTP_404_NOT_FOUND
        )

        self.assertEqual(Comment.objects.count(), 0)

    # --------------------------------------------------
    # TEST 11: Anonymous user
    # --------------------------------------------------

    def test_anonymous_user_cannot_read_or_write(self):
        self.client.force_authenticate(user=None)

        read = self.client.get(self.url)

        write = self.client.post(
            self.url,
            {"content": "Unauthorized"},
            format="json"
        )

        self.assertIn(read.status_code, (401, 403))
        self.assertIn(write.status_code, (401, 403))

        self.assertEqual(Comment.objects.count(), 0)

    # --------------------------------------------------
    # TEST 12: All forbidden account states
    # --------------------------------------------------

    def test_pending_rejected_and_inactive_users_cannot_read_or_write(self):
        users = (
            self.pending_user,
            self.rejected_user,
            self.inactive_user,
        )

        for user in users:
            with self.subTest(user=user.email):
                self.client.force_authenticate(user=user)

                read = self.client.get(self.url)

                write = self.client.post(
                    self.url,
                    {"content": "Not allowed"},
                    format="json"
                )

                self.assertEqual(
                    read.status_code,
                    status.HTTP_403_FORBIDDEN
                )

                self.assertEqual(
                    write.status_code,
                    status.HTTP_403_FORBIDDEN
                )

                self.assertEqual(
                    Comment.objects.count(),
                    0
                )

    # --------------------------------------------------
    # TEST 13: Approved user can read shared case
    # --------------------------------------------------

    def test_another_approved_user_can_read_comments(self):
        comment = Comment.objects.create(
            case=self.case,
            author=self.doctor,
            content="Shared case note"
        )

        self.client.force_authenticate(
            user=self.other_doctor
        )

        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(
            response.data["comments"][0]["id"],
            comment.pk
        )

    # --------------------------------------------------
    # TEST 14: Approved user can comment on open case
    # --------------------------------------------------

    def test_other_approved_user_can_comment_on_open_case(self):
        # Matches the team's current can_create_comment() rule.
        self.client.force_authenticate(
            user=self.other_doctor
        )

        response = self.client.post(
            self.url,
            {"content": "Cross-team update"},
            format="json"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED
        )

        comment = Comment.objects.get(
            pk=response.data["id"]
        )

        self.assertEqual(
            comment.author_id,
            self.other_doctor.pk
        )

        self.assertEqual(
            comment.case_id,
            self.case.pk
        )

    # --------------------------------------------------
    # TEST 15: Unsupported HTTP methods
    # --------------------------------------------------

    def test_put_and_delete_are_not_supported(self):
        put = self.client.put(
            self.url,
            {"content": "Changed"},
            format="json"
        )

        delete = self.client.delete(self.url)

        self.assertEqual(
            put.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED
        )

        self.assertEqual(
            delete.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED
        )

        self.assertEqual(Comment.objects.count(), 0)

    # --------------------------------------------------
    # TEST 16: Preserve history after author deletion
    # --------------------------------------------------

    def test_comment_history_remains_after_non_creator_author_deleted(self):
        User = get_user_model()

        temporary_author = User.objects.create_user(
            email="comments.temporary@example.test",
            name="Temporary Author",
            password="test-password-123!",
            is_active=True,
            approval_status="approved",
        )

        comment = Comment.objects.create(
            case=self.case,
            author=temporary_author,
            content="Historical handoff note",
        )

        temporary_author.delete()
        comment.refresh_from_db()

        self.assertIsNone(comment.author_id)

        self.assertEqual(
            comment.content,
            "Historical handoff note"
        )

        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(
            response.data["comments"][0]["author"],
            None
        )