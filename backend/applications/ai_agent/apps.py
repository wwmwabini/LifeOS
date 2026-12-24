"""App configuration for applications.ai_agent."""

from django.apps import AppConfig


class AiAgentConfig(AppConfig):
    """Configuration for the AI Assistant application."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'applications.ai_agent'
    verbose_name = 'AI Assistant'

    def ready(self) -> None:
        from .tools.base import autodiscover

        autodiscover()
