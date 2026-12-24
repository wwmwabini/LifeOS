"""Celery tasks. Schedule these in Django admin under Periodic tasks."""

from celery import shared_task

from . import preparation
from .runner import execute_run, heal_runs


@shared_task
def execute_run_task(run_id: str) -> None:
    execute_run(run_id)


@shared_task
def heal_agent_runs() -> None:
    """Recover interrupted runs and start retries that are due."""
    heal_runs()


@shared_task
def prepare_study(
    topic_id: str = '',
    user_email: str = '',
    agent: str = '',
    force: bool = False,
) -> list[str]:
    """Prepare study material. All arguments are optional."""
    return preparation.prepare(topic_id, user_email, agent, force)


@shared_task
def retry_failed_studies(
    hours: int = 24, user_email: str = '', run_id: str = ''
) -> list[str]:
    """Run recently failed studies again."""
    return preparation.retry_failed(hours, user_email, run_id)
