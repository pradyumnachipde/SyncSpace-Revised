from django.contrib.auth.models import User
from rest_framework import serializers
from .models import Team, TeamMembership, Project, Task, Comment, ActivityLog


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name"]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "password"]

    def validate_email(self, value):
        if value and User.objects.filter(email=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data["username"],
            email=validated_data.get("email", ""),
            first_name=validated_data.get("first_name", ""),
            last_name=validated_data.get("last_name", ""),
            password=validated_data["password"],
        )


class TeamMembershipSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = TeamMembership
        fields = ["id", "user", "role", "joined_at"]


class TeamSerializer(serializers.ModelSerializer):
    created_by = UserSerializer(read_only=True)
    members_count = serializers.IntegerField(source="memberships.count", read_only=True)
    projects_count = serializers.IntegerField(source="projects.count", read_only=True)
    user_role = serializers.SerializerMethodField()

    class Meta:
        model = Team
        fields = [
            "id",
            "name",
            "invite_code",
            "created_by",
            "members_count",
            "projects_count",
            "user_role",
            "created_at",
        ]
        read_only_fields = ["invite_code", "created_by", "created_at"]

    def get_user_role(self, obj):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return None
        membership = obj.memberships.filter(user=request.user).first()
        return membership.role if membership else None


class TeamDetailSerializer(TeamSerializer):
    members = TeamMembershipSerializer(source="memberships", many=True, read_only=True)

    class Meta(TeamSerializer.Meta):
        fields = TeamSerializer.Meta.fields + ["members"]


class ProjectSerializer(serializers.ModelSerializer):
    team_name = serializers.CharField(source="team.name", read_only=True)
    created_by = UserSerializer(read_only=True)
    tasks_count = serializers.IntegerField(source="tasks.count", read_only=True)
    done_tasks_count = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = [
            "id",
            "team",
            "team_name",
            "name",
            "description",
            "deadline",
            "created_by",
            "tasks_count",
            "done_tasks_count",
            "created_at",
        ]
        read_only_fields = ["created_by", "created_at"]

    def get_done_tasks_count(self, obj):
        return obj.tasks.filter(status="DONE").count()

    def validate_team(self, value):
        request = self.context.get("request")
        if not TeamMembership.objects.filter(user=request.user, team=value).exists():
            raise serializers.ValidationError("You are not a member of this team.")
        return value


class CommentSerializer(serializers.ModelSerializer):
    author = UserSerializer(read_only=True)

    class Meta:
        model = Comment
        fields = ["id", "task", "author", "body", "created_at"]
        read_only_fields = ["author", "created_at"]


class ActivityLogSerializer(serializers.ModelSerializer):
    actor = UserSerializer(read_only=True)

    class Meta:
        model = ActivityLog
        fields = ["id", "task", "actor", "action_text", "created_at"]


class TaskSerializer(serializers.ModelSerializer):
    project_name = serializers.CharField(source="project.name", read_only=True)
    team_id = serializers.IntegerField(source="project.team_id", read_only=True)
    assignee_detail = UserSerializer(source="assignee", read_only=True)
    created_by = UserSerializer(read_only=True)
    comments_count = serializers.IntegerField(source="comments.count", read_only=True)

    class Meta:
        model = Task
        fields = [
            "id",
            "project",
            "project_name",
            "team_id",
            "title",
            "description",
            "type",
            "status",
            "priority",
            "assignee",
            "assignee_detail",
            "created_by",
            "due_date",
            "comments_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_by", "created_at", "updated_at"]

    def validate(self, attrs):
        request = self.context.get("request")
        project = attrs.get("project") or (self.instance.project if self.instance else None)
        assignee = attrs.get("assignee", None)

        if project and not TeamMembership.objects.filter(
            user=request.user, team=project.team
        ).exists():
            raise serializers.ValidationError("You are not a member of this project's team.")

        if project and assignee:
            if not TeamMembership.objects.filter(user=assignee, team=project.team).exists():
                raise serializers.ValidationError(
                    {"assignee": "Assignee must be a member of this project's team."}
                )

        return attrs


class TaskDetailSerializer(TaskSerializer):
    comments = CommentSerializer(many=True, read_only=True)
    activity_logs = ActivityLogSerializer(many=True, read_only=True)

    class Meta(TaskSerializer.Meta):
        fields = TaskSerializer.Meta.fields + ["comments", "activity_logs"]