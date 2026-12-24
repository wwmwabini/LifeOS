"""App configuration for applications.bible_study."""

from django.apps import AppConfig
from django.db.models.signals import post_migrate


def _seed_bible_after_migrate(sender, **kwargs) -> None:
    """Ensure the 66 canonical Bible books exist after every migration."""
    if sender.name != 'applications.bible_study':
        return
    from .services import seed_bible_books

    seed_bible_books()


class BibleStudyConfig(AppConfig):
    """Configuration for the Berean Study Log application."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'applications.bible_study'
    verbose_name = 'Berean Study Log'

    def ready(self) -> None:
        post_migrate.connect(_seed_bible_after_migrate, sender=self)
