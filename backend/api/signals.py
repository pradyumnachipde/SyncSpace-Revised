from django.db.models.signals import pre_save, post_save
from django.dispatch import receiver
from .models import Task, ActivityLog


@receiver(pre_save, sender=Task)
def log_task_changes(sender, instance, **kwargs):
    if not instance.pk:
        return
    try:
        old_task = Task.objects.get(pk=instance.pk)
    except Task.DoesNotExist:
        return

    actor = getattr(instance, "_actor", None)

    if old_task.status != instance.status:
        ActivityLog.objects.create(
            task=instance,
            actor=actor,
            action_text=f"changed status from {old_task.get_status_display()} to {instance.get_status_display()}",
        )
    if old_task.priority != instance.priority:
        ActivityLog.objects.create(
            task=instance,
            actor=actor,
            action_text=f"changed priority from {old_task.get_priority_display()} to {instance.get_priority_display()}",
        )
    if old_task.assignee_id != instance.assignee_id:
        old_name = old_task.assignee.username if old_task.assignee else "Unassigned"
        new_name = instance.assignee.username if instance.assignee else "Unassigned"
        ActivityLog.objects.create(
            task=instance,
            actor=actor,
            action_text=f"reassigned from {old_name} to {new_name}",
        )


@receiver(post_save, sender=Task)
def log_task_created(sender, instance, created, **kwargs):
    if created:
        actor = getattr(instance, "_actor", None) or instance.created_by
        ActivityLog.objects.create(
            task=instance,
            actor=actor,
            action_text=f"created this {instance.get_type_display().lower()}",
        )