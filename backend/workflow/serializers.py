from rest_framework import serializers
from .models import Case, Task, Blocker
from accounts.permissions import can_resolve_blocker



class TaskSerializer(serializers.ModelSerializer):

    class Meta:
        model = Task

        fields = [
            "id",
            "case",
            "title",
            "description",
            "status",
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
        
class CaseSerializer(serializers.ModelSerializer):

    class Meta:
        model = Case
        fields = [
            "id",
            "title",
            "patient_full_name",
            "priority",
            "status",
            "created_at",
            "lead_department",
            
        ]

        read_only_fields = fields
        


class CaseDetailSerializer(CaseSerializer):

    tasks = TaskSerializer(many=True, read_only=True)

    class Meta(CaseSerializer.Meta):

        fields = CaseSerializer.Meta.fields + [
            "date_of_birth",
            "cni",
            "gender",
            "initial_note",
            "created_by",
            "closed_by",
            "updated_at",
            "completed_at",
            "tasks",
        ]

        read_only_fields = fields
        
class TaskCreateSerializer(serializers.ModelSerializer):

    class Meta:
        model = Task

        fields = [
            "case",
            "title",
            "description",
            "assigned_department",
            "current_assignee",
            "due_at",
        ]
        
class FirstTaskCreateSerializer(TaskCreateSerializer):

    class Meta(TaskCreateSerializer.Meta):
        fields = [
            field
            for field in TaskCreateSerializer.Meta.fields
            if field != "case"
        ]


class CaseCreateSerializer (serializers.ModelSerializer):
    
    first_task = FirstTaskCreateSerializer()
    class Meta:
        model = Case
        fields = [
            "patient_full_name",
            "date_of_birth",
            "cni",
            "gender",
            "title",
            "initial_note",
            "priority",
            "lead_department",
            "first_task",
        ]


class CaseUpdateSerializer(serializers.ModelSerializer):
    
    class Meta:
        model = Case
        fields = [
            "patient_full_name",
            "date_of_birth",
            "cni",
            "gender",
            "title",
            "initial_note",
            "priority",
            # "lead_department",
        ]
        
class TaskUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Task
        fields = [
            "title",
            "description",
            "due_at",
        ]
        
class TaskReassignSerializer(serializers.ModelSerializer):
    class Meta:
        model = Task
        
        fields = [
            "current_assignee",
            "assigned_department",
        ]       
        extra_kwargs = {
            "current_assignee": {"required": True},
            "assigned_department": {"required": False},
        }

class TaskExceptionalReassignSerializer(TaskReassignSerializer):

    reason = serializers.CharField(required=True,allow_blank=False)
        
    class Meta(TaskReassignSerializer.Meta):
        fields = TaskReassignSerializer.Meta.fields + ["reason"]


class TaskExceptionalCancelSerializer(serializers.Serializer):
    reason = serializers.CharField(required=True,allow_blank=False)


class BlockerSerializer(serializers.ModelSerializer):

    can_resolve = serializers.SerializerMethodField()

    class Meta:
        model = Blocker

        fields = [
            "id",
            "task",
            "reason",
            "description",
            "status",
            "reported_by",
            "reported_at",
            "resolved_by",
            "resolved_at",
            "can_resolve",
        ]

        read_only_fields = fields

    def get_can_resolve(self, obj):
        request = self.context.get("request")

        if request is None:
            return False

        return can_resolve_blocker(request.user, obj)


class ReportBlockerSerializer(serializers.ModelSerializer):

    class Meta:
        model = Blocker

        fields = [
            "reason",
            "description",
        ]