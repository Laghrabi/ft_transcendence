from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
from rest_framework.exceptions import PermissionDenied

from accounts.permissions import IsApprovedUser, can_view_case
from .serializers import (
     CaseCreateSerializer, 
     CaseDetailSerializer, 
     CaseSerializer, 
     TaskCreateSerializer, 
     TaskSerializer,
    TaskUpdateSerializer,
    TaskReassignSerializer,
    TaskExceptionalReassignSerializer,
    TaskExceptionalCancelSerializer,
    BlockerSerializer,
    ReportBlockerSerializer
)

from .services import create_case, create_task
from .models import Case, Task
from django.shortcuts import get_object_or_404
from .serializers import CaseUpdateSerializer
from .services import( 
    update_case, 
    close_case, 
    start_task, 
    complete_task,
    update_task,
    cancel_task,
    reassign_task,
    exceptionally_reassign_task,
    exceptionally_cancel_task,
    report_blocker,
    list_task_blockers,
    get_blocker_details,
    resolve_blocker
)


class CaseListCreateAPIView(APIView):

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def post(self, request):
        serializer = CaseCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        case = create_case(request.user, serializer.validated_data)
        return Response(CaseDetailSerializer(case).data, status=status.HTTP_201_CREATED)
    def get(self, request):
         cases = Case.objects.all()
         serializer = CaseSerializer(cases, many=True)

         return Response(serializer.data, status=status.HTTP_200_OK)


class CaseDetailAPIView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedUser]

    def get(self, request, case_id):
        case = get_object_or_404(Case, id=case_id)
        if not can_view_case(request.user, case):
            raise PermissionDenied("You cannot view this case.")
        serializer = CaseDetailSerializer(case)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    def patch(self, request, case_id):

        serializer = CaseUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        case = update_case(request.user, case_id, serializer.validated_data )

        return Response(CaseDetailSerializer(case).data, status=status.HTTP_200_OK)


class CaseCloseAPIView(APIView):

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def post(self, request, case_id):
       case = close_case(request.user, case_id)
       return Response(CaseDetailSerializer(case).data, status=status.HTTP_200_OK)


class TaskStartAPIView(APIView):

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def post(self, request, task_id):
        task = start_task(request.user, task_id)
        return Response( TaskSerializer(task).data, status=status.HTTP_200_OK)


class TaskCompleteAPIView(APIView):

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def post(self, request, task_id):
        task = complete_task(request.user, task_id)

        return Response(TaskSerializer(task).data,status=status.HTTP_200_OK)
    

class TaskListCreateAPIView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedUser]

    def post(self, request):
        serializer = TaskCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        task = create_task(request.user, serializer.validated_data)
        return Response(TaskSerializer(task).data, status=status.HTTP_201_CREATED)
    
    def get(self, request):
        tasks = Task.objects.filter(current_assignee=request.user)
        serializer = TaskSerializer(tasks, many=True)

        return Response(serializer.data, status=status.HTTP_200_OK)

class TaskDetailAPIView(APIView):

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def patch(self, request, task_id):
        serializer = TaskUpdateSerializer(data=request.data,partial=True)

        serializer.is_valid(raise_exception=True)

        task = update_task(request.user,task_id,serializer.validated_data)

        return Response(TaskSerializer(task).data,status=status.HTTP_200_OK)

class TaskCancelAPIView(APIView):

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def post(self, request, task_id):
        task = cancel_task(request.user, task_id)

        return Response(TaskSerializer(task).data,status=status.HTTP_200_OK)

class TaskReassignAPIView(APIView):

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def post(self, request, task_id):

        serializer = TaskReassignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        task = reassign_task(request.user,task_id,serializer.validated_data)

        return Response(TaskSerializer(task).data,status=status.HTTP_200_OK)


class TaskExceptionalReassignAPIView(APIView):

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def post(self, request, task_id):

        serializer = TaskExceptionalReassignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        task = exceptionally_reassign_task(request.user,task_id,serializer.validated_data)

        return Response(TaskSerializer(task).data,status=status.HTTP_200_OK)


class TaskExceptionalCancelAPIView(APIView):

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def post(self, request, task_id):

        serializer = TaskExceptionalCancelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        task = exceptionally_cancel_task(request.user,task_id,serializer.validated_data)

        return Response(TaskSerializer(task).data, status=status.HTTP_200_OK)


class TaskBlockerListCreateView(APIView):

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def get(self, request, task_id):

        blockers = list_task_blockers(user=request.user,task_id=task_id)
        serializer = BlockerSerializer(blockers,many=True, context={"request": request})

        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, task_id):

        serializer = ReportBlockerSerializer(data=request.data)
        
        serializer.is_valid(raise_exception=True)

        blocker = report_blocker(user=request.user, task_id=task_id, **serializer.validated_data)
        response_serializer = BlockerSerializer(blocker,context={"request": request})

        return Response(response_serializer.data,status=status.HTTP_201_CREATED)

class BlockerDetailView(APIView):

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def get(self, request, blocker_id):

        blocker = get_blocker_details(user=request.user,blocker_id=blocker_id)
        serializer = BlockerSerializer(blocker,context={"request": request})

        return Response(serializer.data,status=status.HTTP_200_OK)

class BlockerResolveView(APIView):

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def post(self, request, blocker_id):

        blocker = resolve_blocker(user=request.user,blocker_id=blocker_id)
        serializer = BlockerSerializer(blocker,context={"request": request})

        return Response(serializer.data,status=status.HTTP_200_OK)