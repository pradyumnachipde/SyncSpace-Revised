from django.db.models import Count
from rest_framework import generics, viewsets, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Team, TeamMembership, Project, Task, Comment, ActivityLog
from .permissions import IsTeamMember, IsTeamOwner
from .serializers import (
    RegisterSerializer,
    UserSerializer,
    TeamSerializer,
    TeamDetailSerializer,
    ProjectSerializer,
    TaskSerializer,
    TaskDetailSerializer,
    CommentSerializer,
    ActivityLogSerializer,
)


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class DashboardStatsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user_teams = Team.objects.filter(memberships__user=request.user).distinct()
        user_projects = Project.objects.filter(team__in=user_teams)
        user_tasks = Task.objects.filter(project__in=user_projects)

        status_counts = dict(
            user_tasks.values_list("status").annotate(count=Count("id"))
        )
        priority_counts = dict(
            user_tasks.values_list("priority").annotate(count=Count("id"))
        )
        type_counts = dict(
            user_tasks.values_list("type").annotate(count=Count("id"))
        )
        recent_activity = ActivityLog.objects.filter(
            task__project__in=user_projects
        ).select_related("actor", "task")[:10]

        return Response(
            {
                "total_teams": user_teams.count(),
                "total_projects": user_projects.count(),
                "total_tasks": user_tasks.count(),
                "completed_tasks": status_counts.get("DONE", 0),
                "by_status": {
                    "TODO": status_counts.get("TODO", 0),
                    "IN_PROGRESS": status_counts.get("IN_PROGRESS", 0),
                    "IN_REVIEW": status_counts.get("IN_REVIEW", 0),
                    "DONE": status_counts.get("DONE", 0),
                },
                "by_priority": {
                    "LOW": priority_counts.get("LOW", 0),
                    "MEDIUM": priority_counts.get("MEDIUM", 0),
                    "HIGH": priority_counts.get("HIGH", 0),
                },
                "by_type": {
                    "BUG": type_counts.get("BUG", 0),
                    "FEATURE": type_counts.get("FEATURE", 0),
                    "TASK": type_counts.get("TASK", 0),
                },
                "recent_activity": ActivityLogSerializer(
                    recent_activity, many=True
                ).data,
            }
        )


class TeamViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated, IsTeamMember]

    def get_queryset(self):
        return Team.objects.filter(memberships__user=self.request.user).distinct()

    def get_serializer_class(self):
        if self.action == "retrieve":
            return TeamDetailSerializer
        return TeamSerializer

    def get_permissions(self):
        if self.action in ["update", "partial_update", "destroy", "remove_member"]:
            return [permissions.IsAuthenticated(), IsTeamOwner()]
        return [permissions.IsAuthenticated(), IsTeamMember()]

    def perform_create(self, serializer):
        team = serializer.save(created_by=self.request.user)
        TeamMembership.objects.create(
            user=self.request.user, team=team, role="OWNER"
        )

    @action(detail=False, methods=["post"], permission_classes=[permissions.IsAuthenticated])
    def join(self, request):
        invite_code = request.data.get("invite_code", "").strip().upper()
        if not invite_code:
            return Response(
                {"detail": "Invite code is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        team = Team.objects.filter(invite_code=invite_code).first()
        if not team:
            return Response(
                {"detail": "Invalid invite code."},
                status=status.HTTP_404_NOT_FOUND,
            )
        membership, created = TeamMembership.objects.get_or_create(
            user=request.user, team=team, defaults={"role": "MEMBER"}
        )
        if not created:
            return Response(
                {"detail": "You are already a member of this team."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            TeamDetailSerializer(team, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["delete"])
    def leave(self, request, pk=None):
        team = self.get_object()
        membership = TeamMembership.objects.filter(
            user=request.user, team=team
        ).first()
        if not membership:
            return Response(
                {"detail": "Not a member."}, status=status.HTTP_400_BAD_REQUEST
            )
        if membership.role == "OWNER":
            return Response(
                {"detail": "Team owner cannot leave the team. Delete the team instead."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        membership.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["delete"], url_path="members/(?P<user_id>[^/.]+)")
    def remove_member(self, request, pk=None, user_id=None):
        team = self.get_object()
        membership = TeamMembership.objects.filter(
            team=team, user_id=user_id
        ).first()
        if not membership:
            return Response(
                {"detail": "Member not found."}, status=status.HTTP_404_NOT_FOUND
            )
        if membership.role == "OWNER":
            return Response(
                {"detail": "Cannot remove the team owner."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        membership.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    permission_classes = [permissions.IsAuthenticated, IsTeamMember]
    filterset_fields = ["team"]
    search_fields = ["name", "description"]

    def get_queryset(self):
        return (
            Project.objects.filter(team__memberships__user=self.request.user)
            .select_related("team", "created_by")
            .distinct()
        )

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class TaskViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated, IsTeamMember]
    filterset_fields = ["project", "status", "priority", "type", "assignee"]
    search_fields = ["title", "description"]
    ordering_fields = ["updated_at", "created_at", "due_date", "priority"]

    def get_queryset(self):
        return (
            Task.objects.filter(project__team__memberships__user=self.request.user)
            .select_related("project", "assignee", "created_by")
            .distinct()
        )

    def get_serializer_class(self):
        if self.action == "retrieve":
            return TaskDetailSerializer
        return TaskSerializer

    def perform_create(self, serializer):
        instance = serializer.save(created_by=self.request.user)
        instance._actor = self.request.user

    def perform_update(self, serializer):
        serializer.instance._actor = self.request.user
        serializer.save()


class CommentViewSet(viewsets.ModelViewSet):
    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticated, IsTeamMember]
    filterset_fields = ["task"]

    def get_queryset(self):
        return Comment.objects.filter(
            task__project__team__memberships__user=self.request.user
        ).select_related("author", "task")

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)