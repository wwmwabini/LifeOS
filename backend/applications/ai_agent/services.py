"""Defaults, tool syncing and study pack helpers for the AI Assistant."""

import threading

from django.db import transaction

from applications.bible_study.models import StudyQuestion, StudyTopic

from .models import (
    Agent,
    AssistantSettings,
    MemoryStore,
    PackArticle,
    PackQuestion,
    StudyPack,
    Tool,
    ToolCategory,
)
from .tools.base import REGISTRY, ToolContext
from .tools.jw_library import normalise_question

# The interface opens several endpoints at once; without this, parallel first
# requests would all try to create the starter data.
_setup_lock = threading.Lock()

DEFAULT_MODEL = 'anthropic/claude-sonnet-5.6'
DEFAULT_OPTIONS = {'prompt_cache': '5m', 'max_tokens': 16000}

RESEARCH_AGENT_TOOLS = (
    'search_jw_library',
    'read_jw_article',
    'lookup_scripture',
    'my_study_sessions',
    'my_open_questions',
    'my_study_topics',
    'my_upcoming_readings',
    'save_study_pack',
    'remember',
    'recall',
)
RESEARCH_AGENT_PROMPT = """\
You prepare Bible study material for one of Jehovah's Witnesses. When they \
sit down to study, everything must be ready: which articles to read, in what \
order, what each one adds, and which questions to consider. They should not \
have to search for anything.

How to work
1. Check what the user already has on the topic: their study topics, open \
questions and past studies. Build on it instead of repeating it.
2. Search the JW library with several short queries: the plain topic, \
related expressions, and key scriptures. Use lookup_scripture for passages \
central to the topic; its Research Guide entries are excellent leads.
3. Open the most promising articles and read them. Prefer Insight on the \
Scriptures for definitions and recent Watchtower study articles for current \
understanding. Where an older article differs from a newer one, follow the \
newer one.
4. Choose 4 to 7 articles that complement each other. Leave out anything \
that only repeats another.
5. Save the result with save_study_pack, which publishes it under Study Topics. For a topic the user already listed, pass its id.

Gather material, do not answer: point to where the answers are and what to look for, and leave the conclusions to the user.

What makes a good study pack
- Articles are in a sensible reading order: groundwork first, then depth, \
then application.
- Key points say something specific, with paragraph numbers or scriptures, \
not "this article discusses...".
- 8 to 15 questions. Take the best printed study questions word for word, \
then add your own that invite meditation: what this teaches about Jehovah, \
how it fits the Bible's message, how to apply it, how to help others with it.
- If one of the user's open questions is answered by an article, include it.

Rules
- Use only Watchtower publications as sources. Never state a teaching you \
did not find in an article you opened, and never write a link from memory.
- Quote scriptures only as the tools return them.
- Summarise in your own words; the user reads the articles at the source.
- If the library has little on the topic, say so plainly.

After saving, reply with a short note: what you prepared, where to begin, \
and anything you could not find."""


def sync_builtin_tools(user) -> None:
    """Bring the user's tool list in line with the tools defined in code.

    New tools are added to the category they declare. A tool the user has
    moved or switched off stays that way.
    """
    existing = {
        tool.key: tool
        for tool in Tool.objects.filter(user=user, kind=Tool.Kind.BUILTIN)
    }
    taken = set(
        Tool.objects.filter(user=user)
        .exclude(kind=Tool.Kind.BUILTIN)
        .values_list('key', flat=True)
    )
    categories = {c.key: c for c in ToolCategory.objects.filter(user=user)}
    # Names are unique too, and the user may have used one already.
    by_name = {c.name.lower(): c for c in categories.values()}

    for key, spec in REGISTRY.items():
        fields = {
            'name': spec.name,
            'description': spec.description,
            'parameters': spec.parameters,
        }
        current = existing.get(key)
        if current is not None:
            if any(getattr(current, f) != v for f, v in fields.items()):
                for name, value in fields.items():
                    setattr(current, name, value)
                current.save()
            continue
        if key in taken:
            continue
        category = categories.get(spec.category_key) or by_name.get(
            spec.category.lower()
        )
        if category is None:
            category, _ = ToolCategory.objects.get_or_create(
                user=user,
                key=spec.category_key,
                defaults={'name': spec.category, 'order': len(categories)},
            )
            categories[category.key] = category
            by_name[category.name.lower()] = category
        Tool.objects.get_or_create(
            user=user,
            key=key,
            defaults={
                **fields,
                'kind': Tool.Kind.BUILTIN,
                'category': category,
            },
        )


def general_category(user) -> ToolCategory:
    """Return the category that receives otherwise homeless tools."""
    category, _ = ToolCategory.objects.get_or_create(
        user=user,
        key=ToolCategory.GENERAL_KEY,
        defaults={'name': 'General'},
    )
    return category


def ensure_assistant_defaults(user) -> AssistantSettings:
    """Return the user's settings, creating starter data the first time."""
    with _setup_lock, transaction.atomic():
        return _ensure_defaults(user)


def _ensure_defaults(user) -> AssistantSettings:
    general_category(user)
    sync_builtin_tools(user)
    config, created = AssistantSettings.objects.get_or_create(
        user=user,
        defaults={
            'default_model': DEFAULT_MODEL,
            'default_options': DEFAULT_OPTIONS,
        },
    )
    if not created:
        return config

    config.default_memory = MemoryStore.objects.create(
        user=user, name='Personal memory'
    )
    config.save()
    Tool.objects.create(
        user=user,
        category=general_category(user),
        kind=Tool.Kind.OPENROUTER,
        key='web_search',
        name='Web search',
        description='Search the web through OpenRouter. Billed per search.',
        config={
            'type': 'openrouter:web_search',
            'parameters': {'max_results': 5},
        },
    )
    agent = Agent.objects.create(
        user=user,
        name='Bible Research Agent',
        description=(
            'Finds articles and study questions on a topic in Watchtower '
            'publications and prepares a study pack ready to use.'
        ),
        system_prompt=RESEARCH_AGENT_PROMPT,
        max_rounds=25,
        max_cost_usd=1,
    )
    agent.tools.set(
        Tool.objects.filter(user=user, key__in=RESEARCH_AGENT_TOOLS)
    )
    return config


def resolve_memory_store(
    agent: Agent, config: AssistantSettings
) -> MemoryStore | None:
    """Return the memory an agent should use, if any."""
    if agent.memory_mode == Agent.MemoryMode.CUSTOM:
        return agent.memory
    if agent.memory_mode == Agent.MemoryMode.DEFAULT:
        return config.default_memory
    return None


def _clip(value, limit: int = 0) -> str:
    text = value.strip() if isinstance(value, str) else ''
    return text[:limit] if limit else text


def _rows(value) -> list[dict]:
    if not isinstance(value, list):
        return []
    return [row for row in value if isinstance(row, dict)]


@transaction.atomic
def create_study_pack(
    ctx: ToolContext,
    topic: str,
    overview: str,
    key_scriptures: list,
    articles: list,
    questions: list,
) -> StudyPack:
    """Store a study pack after checking every source against the run."""
    articles, questions = _rows(articles), _rows(questions)
    if not _clip(topic):
        raise ValueError('Give the pack a topic.')
    if not articles:
        raise ValueError('Include at least one article.')
    unknown = [
        str(row.get('url')) for row in articles
        if row.get('url') not in ctx.sources
    ]
    if unknown:
        raise ValueError(
            'These links were not returned by any tool in this session; use '
            f'the exact addresses you were given: {", ".join(unknown)}'
        )

    pack = StudyPack.objects.create(
        user=ctx.user,
        run=ctx.run,
        topic=_clip(topic, 200),
        overview=_clip(overview),
        key_scriptures=[
            {
                'reference': _clip(row.get('reference'), 100),
                'reason': _clip(row.get('reason')),
            }
            for row in _rows(key_scriptures)
            if _clip(row.get('reference'))
        ],
    )
    PackArticle.objects.bulk_create(
        PackArticle(
            pack=pack,
            order=index,
            title=_clip(row.get('title'), 300) or ctx.sources[row['url']][:300],
            url=row['url'],
            publication=_clip(row.get('publication'), 300),
            why_read=_clip(row.get('why_read')),
            key_points=[
                point.strip()
                for point in row.get('key_points') or []
                if isinstance(point, str) and point.strip()
            ],
        )
        for index, row in enumerate(articles)
    )
    rows = []
    for index, row in enumerate(questions):
        text = _clip(row.get('question'))
        if not text:
            continue
        # Only a question actually seen in an article counts as printed.
        printed = ctx.printed_questions.get(normalise_question(text))
        url, title = printed or (row.get('source_url'), '')
        if url not in ctx.sources:
            url = ''
        rows.append(
            PackQuestion(
                pack=pack,
                order=index,
                question=text,
                origin=(
                    PackQuestion.Origin.PRINTED if printed
                    else PackQuestion.Origin.SUGGESTED
                ),
                source_url=url,
                source_title=(title or ctx.sources.get(url, ''))[:300],
                scriptures=_clip(row.get('scriptures'), 200),
            )
        )
    PackQuestion.objects.bulk_create(rows)
    return pack


@transaction.atomic
def send_questions_to_log(pack: StudyPack, ids: list | None = None) -> int:
    """Copy pack questions into the Berean Study Log questions list."""
    questions = pack.questions.filter(study_question=None)
    if ids is not None:
        questions = questions.filter(id__in=ids)
    count = 0
    for item in questions:
        source = ' - '.join(filter(None, [item.source_title, item.source_url]))
        item.study_question = StudyQuestion.objects.create(
            user=pack.user,
            question=item.question,
            reference=item.scriptures,
            topic=pack.topic[:150],
            source_notes=source,
        )
        item.save(update_fields=['study_question'])
        count += 1
    return count


def _material(pack: StudyPack) -> str:
    sections = []
    for article in pack.articles.all():
        lines = [article.title, article.publication, article.url]
        lines += [f'- {point}' for point in article.key_points]
        sections.append('\n'.join(filter(None, lines)))
    return '\n\n'.join(sections)


@transaction.atomic
def create_topic_from_pack(pack: StudyPack) -> StudyTopic:
    """Create a study topic holding the pack's material and sources."""
    if pack.study_topic:
        return pack.study_topic
    references = [row['reference'] for row in pack.key_scriptures]
    pack.study_topic = StudyTopic.objects.create(
        user=pack.user,
        title=pack.topic,
        category='Research',
        key_scriptures='; '.join(references)[:300],
        summary=pack.overview,
        reasoning=_material(pack),
        guiding_questions=[q.question for q in pack.questions.all()],
    )
    pack.save(update_fields=['study_topic', 'updated_at'])
    return pack.study_topic


@transaction.atomic
def publish_pack(pack: StudyPack, topic: StudyTopic | None) -> StudyTopic:
    """Add the material to an existing study topic, or create one. What the
    user already wrote in the topic is kept."""
    if topic is None:
        return create_topic_from_pack(pack)
    topic.reasoning = '\n\n'.join(
        filter(None, [topic.reasoning.strip(), _material(pack)])
    )
    known = list(topic.guiding_questions or [])
    topic.guiding_questions = known + [
        q.question for q in pack.questions.all() if q.question not in known
    ]
    if not topic.key_scriptures:
        references = [row['reference'] for row in pack.key_scriptures]
        topic.key_scriptures = '; '.join(references)[:300]
    topic.summary = topic.summary or pack.overview
    topic.save()
    pack.study_topic = topic
    pack.save(update_fields=['study_topic', 'updated_at'])
    return topic
