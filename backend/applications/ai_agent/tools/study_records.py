"""Tools that read the user's own Berean Study Log."""

from django.db.models import Q
from django.utils import timezone

from applications.bible_study.models import (
    StudyQuestion,
    StudySession,
    StudyTopic,
    TimetableEntry,
)
from applications.bible_study.services import get_progress_map

from .base import ToolContext, param, tool

CATEGORY = 'Bible Study'
LIMIT = 15
SEARCH = param(
    'string', 'Only include records mentioning this text', required=False
)


def _matching(queryset, text: str, fields: tuple[str, ...]):
    if text.strip():
        condition = Q()
        for name in fields:
            condition |= Q(**{f'{name}__icontains': text.strip()})
        queryset = queryset.filter(condition)
    return queryset[:LIMIT]


@tool(CATEGORY, 'My past studies', {'search': SEARCH})
def my_study_sessions(ctx: ToolContext, search: str = '') -> list[dict]:
    """Read the user's recent Bible study sessions and reflections, to build
    on what they already covered."""
    fields = (
        'passage', 'notes', 'about_jehovah', 'bible_message',
        'personal_application', 'helping_others',
    )
    sessions = StudySession.objects.filter(user=ctx.user)
    return [
        {
            'date': str(item.date),
            **{name: getattr(item, name)[:600] for name in fields},
        }
        for item in _matching(sessions, search, fields)
    ]


@tool(CATEGORY, 'My research questions', {'search': SEARCH})
def my_open_questions(ctx: ToolContext, search: str = '') -> list[dict]:
    """Read questions the user has written down and not yet answered."""
    questions = StudyQuestion.objects.filter(user=ctx.user).exclude(
        status=StudyQuestion.Status.ANSWERED
    )
    return [
        {
            'question': item.question,
            'reference': item.reference,
            'topic': item.topic,
            'status': item.status,
        }
        for item in _matching(
            questions, search, ('question', 'reference', 'topic')
        )
    ]


@tool(CATEGORY, 'My study topics', {'search': SEARCH})
def my_study_topics(ctx: ToolContext, search: str = '') -> list[dict]:
    """Read the user's study topics with key scriptures, notes and guiding
    questions."""
    topics = StudyTopic.objects.filter(user=ctx.user)
    return [
        {
            'id': str(item.id),
            'title': item.title,
            'status': item.status,
            'key_scriptures': item.key_scriptures,
            'summary': item.summary[:800],
            'reasoning': item.reasoning[:1500],
            'guiding_questions': item.guiding_questions,
        }
        for item in _matching(
            topics, search, ('title', 'category', 'summary', 'reasoning')
        )
    ]


@tool(CATEGORY, 'My upcoming readings')
def my_upcoming_readings(ctx: ToolContext) -> list[dict]:
    """See which Bible passages the user has scheduled next, with their
    preparation questions."""
    entries = TimetableEntry.objects.filter(
        user=ctx.user,
        completed=False,
        scheduled_date__gte=timezone.localdate(),
    ).prefetch_related('prep_questions')[:LIMIT]
    return [
        {
            'date': str(item.scheduled_date),
            'passage': item.passage,
            'topic': item.topic_title,
            'notes': item.prep_notes,
            'questions': [q.question for q in item.prep_questions.all()],
        }
        for item in entries
    ]


@tool(CATEGORY, 'My Bible reading progress')
def my_reading_progress(ctx: ToolContext) -> dict:
    """See which chapters the user has read in the current read-through."""
    return {
        book: chapters
        for book, chapters in get_progress_map(ctx.user).items()
        if chapters
    }
