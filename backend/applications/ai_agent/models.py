"""Database models for the AI Assistant application."""

import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone

from .crypto import EncryptedTextField


class TimeStampedModel(models.Model):
    """Abstract base model providing UUID primary key and timestamps."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class MemoryStore(TimeStampedModel):
    """A memory instance that one or more agents can read and write."""

    class Provider(models.TextChoices):
        LOCAL = 'local', 'Built-in'
        MEM0 = 'mem0', 'mem0 Platform'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='ai_memory_stores',
    )
    name = models.CharField(max_length=120)
    provider = models.CharField(
        max_length=20, choices=Provider.choices, default=Provider.LOCAL
    )
    base_url = models.URLField(blank=True, default='')
    api_key = EncryptedTextField(blank=True, default='')
    namespace = models.CharField(max_length=120, blank=True, default='')
    top_k = models.PositiveSmallIntegerField(default=8)
    threshold = models.FloatField(default=0.1)
    rerank = models.BooleanField(default=False)

    class Meta:
        ordering = ['created_at']

    def __str__(self) -> str:
        return self.name

    def save(self, *args, **kwargs) -> None:
        if not self.namespace:
            self.namespace = f'user-{uuid.uuid4().hex[:12]}'
        super().save(*args, **kwargs)


class LocalMemory(TimeStampedModel):
    """One remembered fact inside a built-in memory store."""

    store = models.ForeignKey(
        MemoryStore, on_delete=models.CASCADE, related_name='items'
    )
    namespace = models.CharField(max_length=200)
    content = models.TextField()

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['store', 'namespace'])]

    def __str__(self) -> str:
        return self.content[:60]


def default_email_events() -> list[str]:
    return ['pack_ready', 'run_failed']


class AssistantSettings(TimeStampedModel):
    """Per-user defaults that every agent inherits unless it overrides."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='ai_settings',
    )
    openrouter_api_key = EncryptedTextField(blank=True, default='')
    default_model = models.CharField(max_length=200)
    default_options = models.JSONField(default=dict, blank=True)
    default_memory = models.ForeignKey(
        MemoryStore,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='+',
    )

    # Blank means the account's own address.
    notification_email = models.EmailField(blank=True, default='')
    email_events = models.JSONField(default=default_email_events, blank=True)

    class Meta:
        verbose_name_plural = 'assistant settings'

    def __str__(self) -> str:
        return f'{self.user} - AI settings'


class ToolCategory(TimeStampedModel):
    """User-managed group of tools, e.g. General or Bible Study."""

    GENERAL_KEY = 'general'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='ai_tool_categories',
    )
    # Stable identity for categories declared in code, so that renaming one
    # in the interface does not detach later built-in tools from it.
    key = models.CharField(max_length=80)
    name = models.CharField(max_length=80)
    description = models.CharField(max_length=250, blank=True, default='')
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'name']
        verbose_name_plural = 'tool categories'
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'key'], name='unique_user_tool_category_key'
            ),
            models.UniqueConstraint(
                fields=['user', 'name'], name='unique_user_tool_category_name'
            ),
        ]

    def __str__(self) -> str:
        return self.name


class Tool(TimeStampedModel):
    """Something an agent can call: Python code, a web API, or OpenRouter."""

    class Kind(models.TextChoices):
        BUILTIN = 'builtin', 'Built-in'
        HTTP = 'http', 'HTTP API'
        OPENROUTER = 'openrouter', 'OpenRouter server tool'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='ai_tools',
    )
    category = models.ForeignKey(
        ToolCategory, on_delete=models.PROTECT, related_name='tools'
    )
    kind = models.CharField(max_length=20, choices=Kind.choices)
    # Function name shown to the model.
    key = models.CharField(max_length=64)
    name = models.CharField(max_length=120)
    description = models.TextField()
    parameters = models.JSONField(default=dict, blank=True)
    config = models.JSONField(default=dict, blank=True)
    secret_headers = EncryptedTextField(blank=True, default='')
    is_enabled = models.BooleanField(default=True)

    class Meta:
        ordering = ['name']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'key'], name='unique_user_tool_key'
            )
        ]

    def __str__(self) -> str:
        return self.name


class Agent(TimeStampedModel):
    """A configured assistant: prompt, model, memory and allowed tools."""

    class Status(models.TextChoices):
        ACTIVE = 'active', 'Active'
        PAUSED = 'paused', 'Paused'
        DRAFT = 'draft', 'Draft'

    class MemoryMode(models.TextChoices):
        DEFAULT = 'default', 'Use my default memory'
        CUSTOM = 'custom', 'Use a specific memory'
        NONE = 'none', 'No memory'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='ai_agents',
    )
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True, default='')
    system_prompt = models.TextField(blank=True, default='')
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.ACTIVE
    )
    # Blank model / key and absent options inherit from AssistantSettings.
    model = models.CharField(max_length=200, blank=True, default='')
    openrouter_api_key = EncryptedTextField(blank=True, default='')
    options = models.JSONField(default=dict, blank=True)
    memory_mode = models.CharField(
        max_length=20, choices=MemoryMode.choices, default=MemoryMode.DEFAULT
    )
    memory = models.ForeignKey(
        MemoryStore,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='agents',
    )
    memory_private = models.BooleanField(default=False)
    memory_auto_recall = models.BooleanField(default=True)
    memory_auto_save = models.BooleanField(default=False)
    tools = models.ManyToManyField(Tool, blank=True, related_name='agents')
    max_rounds = models.PositiveSmallIntegerField(default=20)
    max_cost_usd = models.DecimalField(
        max_digits=8, decimal_places=2, null=True, blank=True
    )

    class Meta:
        ordering = ['-updated_at']
        indexes = [models.Index(fields=['user', 'status'])]

    def __str__(self) -> str:
        return self.name


class AgentRun(TimeStampedModel):
    """One task given to an agent, with its progress and result."""

    class Status(models.TextChoices):
        QUEUED = 'queued', 'Queued'
        RUNNING = 'running', 'Running'
        SUCCEEDED = 'succeeded', 'Succeeded'
        FAILED = 'failed', 'Failed'
        CANCELLED = 'cancelled', 'Cancelled'

    LIVE_STATUSES = (Status.QUEUED, Status.RUNNING)

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='ai_runs',
    )
    agent = models.ForeignKey(
        Agent, null=True, on_delete=models.SET_NULL, related_name='runs'
    )
    agent_name = models.CharField(max_length=120)
    task = models.TextField()
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.QUEUED
    )
    output = models.TextField(blank=True, default='')
    error = models.TextField(blank=True, default='')
    model = models.CharField(max_length=200, blank=True, default='')
    prompt_tokens = models.PositiveIntegerField(default=0)
    completion_tokens = models.PositiveIntegerField(default=0)
    cost_usd = models.DecimalField(
        max_digits=12, decimal_places=6, default=0
    )
    heartbeat_at = models.DateTimeField(default=timezone.now)
    # Earlier chat turns; null for a task.
    history = models.JSONField(null=True, blank=True)
    # A run that must end in a saved study pack to count as successful.
    expects_pack = models.BooleanField(default=False)
    attempts = models.PositiveSmallIntegerField(default=0)
    next_retry_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['user', 'status'])]

    def __str__(self) -> str:
        return f'{self.agent_name}: {self.task[:50]}'


class RunStep(models.Model):
    """A tool call made during a run, kept so results can be audited."""

    run = models.ForeignKey(
        AgentRun, on_delete=models.CASCADE, related_name='steps'
    )
    tool_key = models.CharField(max_length=64)
    tool_name = models.CharField(max_length=120)
    arguments = models.JSONField(default=dict, blank=True)
    result = models.TextField(blank=True, default='')
    is_error = models.BooleanField(default=False)
    duration_ms = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['id']

    def __str__(self) -> str:
        return self.tool_name


class StudyPack(TimeStampedModel):
    """Ready-to-use study material prepared by an agent on one topic."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='study_packs',
    )
    run = models.ForeignKey(
        AgentRun,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='study_packs',
    )
    topic = models.CharField(max_length=200)
    overview = models.TextField(blank=True, default='')
    # [{'reference': 'Romans 5:12', 'reason': '...'}]
    key_scriptures = models.JSONField(default=list, blank=True)
    is_studied = models.BooleanField(default=False)
    study_topic = models.ForeignKey(
        'bible_study.StudyTopic',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='study_packs',
    )

    class Meta:
        ordering = ['-created_at']

    def __str__(self) -> str:
        return self.topic


class PackArticle(models.Model):
    """An article to read, linked to its source."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    pack = models.ForeignKey(
        StudyPack, on_delete=models.CASCADE, related_name='articles'
    )
    order = models.PositiveIntegerField(default=0)
    title = models.CharField(max_length=300)
    url = models.URLField(max_length=500)
    publication = models.CharField(max_length=300, blank=True, default='')
    why_read = models.TextField(blank=True, default='')
    key_points = models.JSONField(default=list, blank=True)
    is_done = models.BooleanField(default=False)

    class Meta:
        ordering = ['order']

    def __str__(self) -> str:
        return self.title


class PackQuestion(models.Model):
    """A question to consider while studying the pack."""

    class Origin(models.TextChoices):
        PRINTED = 'printed', 'Printed in the article'
        SUGGESTED = 'suggested', 'Suggested by the agent'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    pack = models.ForeignKey(
        StudyPack, on_delete=models.CASCADE, related_name='questions'
    )
    order = models.PositiveIntegerField(default=0)
    question = models.TextField()
    origin = models.CharField(
        max_length=20, choices=Origin.choices, default=Origin.SUGGESTED
    )
    source_title = models.CharField(max_length=300, blank=True, default='')
    source_url = models.URLField(max_length=500, blank=True, default='')
    scriptures = models.CharField(max_length=200, blank=True, default='')
    is_done = models.BooleanField(default=False)
    study_question = models.ForeignKey(
        'bible_study.StudyQuestion',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='+',
    )

    class Meta:
        ordering = ['order']

    def __str__(self) -> str:
        return self.question[:60]
