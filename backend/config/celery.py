"""Celery application.

    celery -A config worker -l info
    celery -A config beat -l info
"""

import os

from celery import Celery
from celery.signals import worker_init

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

app = Celery('lifeos')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()


@worker_init.connect
def _queue_retries_from_workers(**_kwargs) -> None:
    """Inside a worker, follow-up work belongs on the queue, not a thread."""
    from django.conf import settings

    settings.AI_USE_CELERY = True
