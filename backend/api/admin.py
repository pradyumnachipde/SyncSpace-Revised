from django.contrib import admin
from .models import Team, TeamMembership, Project, Task, Comment, ActivityLog

admin.site.register(Team)
admin.site.register(TeamMembership)
admin.site.register(Project)
admin.site.register(Task)
admin.site.register(Comment)
admin.site.register(ActivityLog)