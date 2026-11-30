from django.db import IntegrityError, transaction
from django.test import TestCase

from .models import Department


class DepartmentNameConstraintTests(TestCase):

    @classmethod
    def setUpTestData(cls):
        cls.department = Department.objects.create(
            name="Emergency"
        )

        cls.other_department = Department.objects.create(
            name="Radiology"
        )

    def test_create_identical_name(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Department.objects.create(name="Emergency")

    def test_create_lowercase_duplicate(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Department.objects.create(name="emergency")

    def test_create_uppercase_duplicate(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Department.objects.create(name="EMERGENCY")

    def test_create_mixed_case_duplicate(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Department.objects.create(name="eMeRgEnCy")

    def test_create_unique_name(self):
        department = Department.objects.create(
            name="Cardiology"
        )

        self.assertIsNotNone(department.pk)

    def test_update_to_duplicate_name(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                self.other_department.name = "emergency"
                self.other_department.save(update_fields=["name"])

        self.other_department.refresh_from_db()

        self.assertEqual(
            self.other_department.name,
            "Radiology"
        )

    def test_update_own_name_capitalization(self):
        self.department.name = "EMERGENCY"
        self.department.save(update_fields=["name"])

        self.department.refresh_from_db()

        self.assertEqual(
            self.department.name,
            "EMERGENCY"
        )

    def test_inactive_department_name_is_reserved(self):
        self.department.is_active = False
        self.department.save(update_fields=["is_active"])

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Department.objects.create(name="emergency")
