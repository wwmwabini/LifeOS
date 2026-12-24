"""Prepare study material by hand.

    manage.py prepare_study                 next waiting topic
    manage.py prepare_study --list          show topics and their ids
    manage.py prepare_study --topic <id>    research one topic
    manage.py prepare_study --retry-failed  rerun recent failures
    manage.py prepare_study --run <id>      rerun one run
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from applications.ai_agent import preparation
from applications.bible_study.models import StudyTopic


class Command(BaseCommand):
    help = 'Gather material for a study topic, or retry failed runs.'

    def add_arguments(self, parser) -> None:
        parser.add_argument('--topic', default='', help='Study topic id.')
        parser.add_argument('--user', default='', help='Only this email.')
        parser.add_argument('--agent', default='', help='Agent name.')
        parser.add_argument(
            '--force', action='store_true',
            help='Run even if material was prepared today.',
        )
        parser.add_argument('--retry-failed', action='store_true')
        parser.add_argument('--hours', type=int, default=24)
        parser.add_argument('--run', default='', help='Retry this run id.')
        parser.add_argument('--list', action='store_true')
        parser.add_argument(
            '--queue', action='store_true',
            help='Send to the Celery worker instead of running here.',
        )

    def handle(self, *args, **options) -> None:
        if options['list']:
            topics = StudyTopic.objects.select_related('user')
            if options['user']:
                topics = topics.filter(user__email__iexact=options['user'])
            for topic in topics:
                state = 'has material' if topic.study_packs.exists() else (
                    'waiting'
                )
                self.stdout.write(
                    f'{topic.id}  [{topic.status}, {state}]  {topic.title}'
                )
            return
        queue = options['queue']
        if queue:
            settings.AI_USE_CELERY = True
        try:
            if options['retry_failed'] or options['run']:
                report = preparation.retry_failed(
                    options['hours'], options['user'], options['run'],
                    background=queue,
                )
            else:
                report = preparation.prepare(
                    options['topic'], options['user'], options['agent'],
                    options['force'], background=queue,
                )
        except ValueError as exc:
            raise CommandError(str(exc)) from exc
        for line in report:
            self.stdout.write(line)
