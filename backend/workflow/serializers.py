from django.contrib.auth import get_user_model
from rest_framework import serializers

from organizations.models import Department
from workflow.models import Blocker, Case, Priority, Task

User = get_user_model()



class UserSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "name", "email"]
        read_only_fields = fields


class DepartmentSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ["id", "name"]
        read_only_fields = fields



class FirstTaskInputSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    assigned_department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all()
    )
    current_assignee = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all()
    )
    due_at = serializers.DateTimeField(required=False, allow_null=True, default=None)


class CaseCreateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    case_type = serializers.CharField(max_length=100)
    priority = serializers.ChoiceField(
        choices=Priority.choices,
        required=False,
        default=Priority.MEDIUM,
    )
    lead_department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all()
    )
    first_task = FirstTaskInputSerializer(required=False, allow_null=True, default=None)


class CaseUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200, required=False)
    description = serializers.CharField(required=False, allow_blank=True)
    case_type = serializers.CharField(max_length=100, required=False)
    priority = serializers.ChoiceField(choices=Priority.choices, required=False)


class CaseSerializer(serializers.ModelSerializer):
    lead_department = DepartmentSummarySerializer(read_only=True)
    created_by = UserSummarySerializer(read_only=True)
    members = UserSummarySerializer(many=True, read_only=True)
    closed_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = Case
        fields = [
            "id",
            "title",
            "description",
            "case_type",
            "priority",
            "status",
            "lead_department",
            "created_by",
            "members",
            "closed_by",
            "created_at",
            "updated_at",
            "completed_at",
        ]
        read_only_fields = fields




class TaskCreateSerializer(serializers.Serializer):
    case = serializers.PrimaryKeyRelatedField(queryset=Case.objects.all())
    title = serializers.CharField(max_length=200)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    assigned_department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all()
    )
    current_assignee = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all()
    )
    due_at = serializers.DateTimeField(required=False, allow_null=True, default=None)


class TaskUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200, required=False)
    description = serializers.CharField(required=False, allow_blank=True)
    due_at = serializers.DateTimeField(required=False, allow_null=True)


class TaskReassignSerializer(serializers.Serializer):
    new_assignee = serializers.PrimaryKeyRelatedField(queryset=User.objects.all())
    new_department = serializers.PrimaryKeyRelatedField(queryset=Department.objects.all())


class TaskSerializer(serializers.ModelSerializer):
    assigned_department = DepartmentSummarySerializer(read_only=True)
    original_assigner = UserSummarySerializer(read_only=True)
    current_assignee = UserSummarySerializer(read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)

    class Meta:
        model = Task
        fields = [
            "id",
            "case",
            "title",
            "description",
            "status",
            "previous_status",
            "assigned_department",
            "original_assigner",
            "current_assignee",
            "due_at",
            "is_overdue",
            "created_at",
            "updated_at",
            "started_at",
            "completed_at",
            "cancelled_at",
        ]
        read_only_fields = fields




class BlockerCreateSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=200)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    priority = serializers.ChoiceField(
        choices=Priority.choices,
        required=False,
        default=Priority.MEDIUM,
    )
    resolver_user = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        required=False,
        allow_null=True,
        default=None,
    )
    resolver_department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(),
        required=False,
        allow_null=True,
        default=None,
    )
    due_at = serializers.DateTimeField(required=False, allow_null=True, default=None)


class BlockerSerializer(serializers.ModelSerializer):
    reported_by = UserSummarySerializer(read_only=True)
    resolver_user = UserSummarySerializer(read_only=True)
    resolver_department = DepartmentSummarySerializer(read_only=True)
    resolved_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = Blocker
        fields = [
            "id",
            "task",
            "reason",
            "description",
            "priority",
            "status",
            "reported_by",
            "resolver_user",
            "resolver_department",
            "due_at",
            "reported_at",
            "resolved_by",
            "resolved_at",
        ]
        read_only_fields = fields