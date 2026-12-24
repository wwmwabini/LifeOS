"""Prepare study material ahead of time. Used by Celery and the command."""

from datetime import timedelta

from django.utils import timezone

from applications.bible_study.models import StudyTopic

from .models import Agent, AgentRun, StudyPack
from .runner import RunRefused, retry_run, start_run


def research_agents(user_email: str = '', agent: str = '') -> list[Agent]:
    """One active research agent per user, optionally chosen by name."""
    agents = Agent.objects.filter(
        status=Agent.Status.ACTIVE, tools__key='save_study_pack'
    ).order_by('created_at')
    if user_email:
        agents = agents.filter(user__email__iexact=user_email)
    if agent:
        agents = agents.filter(name__iexact=agent)
    chosen = {}
    for item in agents:
        chosen.setdefault(item.user_id, item)
    return list(chosen.values())


def waiting_topics(user):
    """Listed topics without material, planned ones first."""
    topics = (
        StudyTopic.objects.filter(user=user, study_packs__isnull=True)
        .exclude(status=StudyTopic.Status.ARCHIVED)
        .order_by('-created_at')
    )
    return sorted(topics, key=lambda t: t.status != StudyTopic.Status.PLANNED)


def _already_prepared(user) -> bool:
    recent = timezone.now() - timedelta(hours=20)
    return (
        StudyPack.objects.filter(user=user, created_at__gte=recent).exists()
        or AgentRun.objects.filter(
            user=user,
            expects_pack=True,
            status__in=AgentRun.LIVE_STATUSES,
        ).exists()
    )


def prepare(
    topic_id: str = '',
    user_email: str = '',
    agent: str = '',
    force: bool = False,
    background: bool = False,
) -> list[str]:
    """Start preparation and describe what happened for each user.

    With ``topic_id`` that topic is researched, whether or not it already
    has material. Otherwise the next waiting topic is used, or the agent
    chooses one.
    """
    wanted = None
    if topic_id:
        wanted = next(
            (
                t for t in StudyTopic.objects.select_related('user')
                if str(t.id) == str(topic_id).strip()
            ),
            None,
        )
        if wanted is None:
            raise ValueError(f'No study topic has the id {topic_id}.')
        user_email = wanted.user.email
    agents = research_agents(user_email, agent)
    if not agents:
        raise ValueError(
            'No active agent with the "Save a study pack" tool was found.'
        )
    report = []
    for item in agents:
        who = item.user.email
        if wanted is None and not force and _already_prepared(item.user):
            report.append(f'{who}: already prepared today (use force).')
            continue
        waiting = [wanted] if wanted else waiting_topics(item.user)
        if waiting:
            topic = waiting[0]
            task = (
                f'Gather study material for my study topic "{topic.title}" '
                f'(id {topic.id}). Publish it to that topic.'
            )
        else:
            task = (
                'I have not chosen a topic for today. Choose one that suits '
                'me, using my open questions, past studies and upcoming '
                'readings, avoiding topics I already have. Gather study '
                'material and publish it.'
            )
        try:
            run = start_run(
                item, task, expects_pack=True, background=background
            )
        except RunRefused as exc:
            report.append(f'{who}: {exc}')
            continue
        run.refresh_from_db()
        report.append(f'{who}: run {run.id} is {run.status}. {run.error}')
    return report


def retry_failed(
    hours: int = 24,
    user_email: str = '',
    run_id: str = '',
    background: bool = False,
) -> list[str]:
    """Run failed study runs again, or one particular run."""
    if run_id:
        runs = [
            r for r in AgentRun.objects.select_related('agent', 'user')
            if str(r.id) == str(run_id).strip()
        ]
        if not runs:
            raise ValueError(f'No run has the id {run_id}.')
    else:
        runs = AgentRun.objects.select_related('agent', 'user').filter(
            status=AgentRun.Status.FAILED,
            history=None,
            created_at__gte=timezone.now() - timedelta(hours=hours),
        )
        if user_email:
            runs = runs.filter(user__email__iexact=user_email)
    report = []
    for run in runs:
        try:
            retry_run(run, background=background)
        except RunRefused as exc:
            report.append(f'{run.id}: {exc}')
            continue
        run.refresh_from_db()
        report.append(f'{run.id}: {run.status}. {run.error}')
    return report or ['Nothing to retry.']
