"""The tool that turns research into saved, ready-to-use material."""

from applications.bible_study.models import StudyTopic

from ..models import StudyPack
from ..services import create_study_pack, publish_pack
from .base import ToolContext, ToolError, param, tool

ARTICLE = {
    'type': 'object',
    'properties': {
        'title': {'type': 'string'},
        'url': {
            'type': 'string',
            'description': 'Exact address returned by a research tool',
        },
        'publication': {
            'type': 'string', 'description': 'Issue and pages',
        },
        'why_read': {
            'type': 'string',
            'description': 'One or two sentences on what it adds',
        },
        'key_points': {
            'type': 'array',
            'items': {'type': 'string'},
            'description': '2-5 points in your own words, with paragraph '
            'or scripture references',
        },
    },
    'required': ['title', 'url', 'why_read', 'key_points'],
}
QUESTION = {
    'type': 'object',
    'properties': {
        'question': {'type': 'string'},
        'source_url': {
            'type': 'string',
            'description': 'Article that prints or answers the question',
        },
        'scriptures': {
            'type': 'string',
            'description': 'Verses that help answer it',
        },
    },
    'required': ['question'],
}
SCRIPTURE = {
    'type': 'object',
    'properties': {
        'reference': {'type': 'string'},
        'reason': {'type': 'string'},
    },
    'required': ['reference', 'reason'],
}


@tool('Bible Study', 'Save a study pack', {
    'topic': param('string', 'Short title for the pack'),
    'overview': param(
        'string', 'A few sentences introducing the topic and a suggested '
        'way through the material',
    ),
    'key_scriptures': param('array', items=SCRIPTURE),
    'articles': param(
        'array', 'Articles you opened, in reading order', items=ARTICLE,
    ),
    'questions': param(
        'array', 'Questions to consider. Copy printed study questions word '
        'for word; add your own where useful.', items=QUESTION,
    ),
    'study_topic_id': param(
        'string', 'Id from my_study_topics when the material is for a topic '
        'the user already listed', required=False,
    ),
})
def save_study_pack(
    ctx: ToolContext,
    topic: str,
    overview: str,
    key_scriptures: list,
    articles: list,
    questions: list,
    study_topic_id: str = '',
) -> dict:
    """Publish finished research under the user's Study Topics. Give material
    to find answers in, not the answers: each key point says what the source
    covers and where to look. Call this once, after reading the articles. Every link
    must come from a research tool in this session."""
    if ctx.run and StudyPack.objects.filter(run=ctx.run).exists():
        raise ToolError('A study pack was already saved in this session.')
    topic_record = None
    if study_topic_id:
        topic_record = next(
            (
                item for item in StudyTopic.objects.filter(user=ctx.user)
                if str(item.id) == study_topic_id
            ),
            None,
        )
        if topic_record is None:
            raise ToolError('There is no study topic with that id.')
    try:
        pack = create_study_pack(
            ctx, topic, overview, key_scriptures, articles, questions
        )
    except ValueError as exc:
        raise ToolError(str(exc)) from exc
    publish_pack(pack, topic_record)
    return {
        'saved': True,
        'articles': pack.articles.count(),
        'printed_questions': pack.questions.filter(origin='printed').count(),
        'suggested_questions': pack.questions.filter(
            origin='suggested'
        ).count(),
    }
