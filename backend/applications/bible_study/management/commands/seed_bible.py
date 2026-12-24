"""Management command to seed the 66 canonical Bible books."""

from django.core.management.base import BaseCommand

from applications.bible_study.constants import TOTAL_BIBLE_CHAPTERS
from applications.bible_study.services import seed_bible_books


class Command(BaseCommand):
    """Idempotently load all 66 Bible books into the database."""

    help = 'Seed or update the 66 canonical Bible books (1,189 chapters).'

    def handle(self, *args, **options) -> None:
        created, updated = seed_bible_books()
        self.stdout.write(
            self.style.SUCCESS(
                f'Bible catalog ready: {created} created, {updated} updated '
                f'({TOTAL_BIBLE_CHAPTERS} total chapters).'
            )
        )
