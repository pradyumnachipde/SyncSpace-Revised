from rest_framework import permissions
from .models import TeamMembership, Team, Project, Task, Comment


def get_team_from_object(obj):
    if isinstance(obj, Team):
        return obj
    if isinstance(obj, Project):
        return obj.team
    if isinstance(obj, Task):
        return obj.project.team
    if isinstance(obj, Comment):
        return obj.task.project.team
    return None


class IsTeamMember(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        team = get_team_from_object(obj)
        if not team:
            return False
        return TeamMembership.objects.filter(user=request.user, team=team).exists()


class IsTeamOwner(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        team = get_team_from_object(obj)
        if not team:
            return False
        return TeamMembership.objects.filter(
            user=request.user, team=team, role="OWNER"
        ).exists()