"""App configuration for core.permissions."""

from django.apps import AppConfig


class PermissionsConfig(AppConfig):
    """Configuration for the shared permissions app."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'core.permissions'
