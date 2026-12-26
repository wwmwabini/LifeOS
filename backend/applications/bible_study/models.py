"""Database models for the Berean Study Log application."""

import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone

from .constants import TOTAL_BIBLE_CHAPTERS


class TimeStampedModel(models.Model):
    """Abstract base model providing UUID primary key and timestamps."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class BibleBook(models.Model):
    """Canonical reference entry for one of the 66 books of the Bible."""

    class Testament(models.TextChoices):
        HEBREW = 'Hebrew-Aramaic', 'Hebrew-Aramaic'
        GREEK = 'Christian Greek', 'Christian Greek'

    id = models.SlugField(primary_key=True, max_length=40)
    order = models.PositiveSmallIntegerField(unique=True)
    name = models.CharField(max_length=60, unique=True)
    short_name = models.CharField(max_length=20)
    chapters = models.PositiveSmallIntegerField()
    testament = models.CharField(max_length=30, choices=Testament.choices)
    category = models.CharField(max_length=40)

    class Meta:
        ordering = ['order']

    def __str__(self) -> str:
        return f'{self.order}. {self.name}'


class ReadingRound(TimeStampedModel):
    """Tracks one complete lifetime read-through cycle of the Bible."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reading_rounds',
    )
    round_number = models.PositiveIntegerField()
    started_at = models.DateField(default=timezone.localdate)
    completed_at = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    chapters_completed = models.PositiveIntegerField(default=0)
    total_chapters = models.PositiveIntegerField(default=TOTAL_BIBLE_CHAPTERS)
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-round_number']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'round_number'],
                name='unique_user_round_number',
            )
        ]
        indexes = [
            models.Index(fields=['user', 'is_active']),
        ]

    def __str__(self) -> str:
        state = (
            'Active' if self.is_active else f'Completed {self.completed_at}'
        )
        return f'{self.user} - Round {self.round_number} ({state})'


class StudyTopic(TimeStampedModel):
    """Deep-dive topical Bible study record."""

    class Status(models.TextChoices):
        ACTIVE = 'active', 'Active'
        PLANNED = 'planned', 'Planned'
        ARCHIVED = 'archived', 'Archived'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='study_topics',
    )
    title = models.CharField(max_length=200)
    category = models.CharField(max_length=120, blank=True, default='')
    key_scriptures = models.CharField(max_length=300, blank=True, default='')
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
    )
    summary = models.TextField(blank=True, default='')
    reasoning = models.TextField(blank=True, default='')
    guiding_questions = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ['-updated_at', '-created_at']
        indexes = [
            models.Index(fields=['user', 'status']),
        ]

    def __str__(self) -> str:
        return self.title


class TimetableEntry(TimeStampedModel):
    """Scheduled upcoming or completed Bible study reading."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='timetable_entries',
    )
    scheduled_date = models.DateField()
    passage = models.CharField(max_length=200)
    book_id = models.CharField(max_length=40, blank=True, default='')
    chapters_planned = models.JSONField(default=list, blank=True)
    topic_title = models.CharField(max_length=200, blank=True, default='')
    prep_notes = models.TextField(blank=True, default='')
    completed = models.BooleanField(default=False)
    linked_study = models.ForeignKey(
        'StudySession',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='linked_timetable_entries',
    )

    class Meta:
        ordering = ['scheduled_date', 'created_at']
        indexes = [
            models.Index(fields=['user', 'scheduled_date']),
            models.Index(fields=['user', 'completed']),
        ]

    def __str__(self) -> str:
        return f'{self.scheduled_date} - {self.passage}'


class PrepQuestion(models.Model):
    """Question prepared ahead of time for a scheduled reading."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    timetable_entry = models.ForeignKey(
        TimetableEntry,
        on_delete=models.CASCADE,
        related_name='prep_questions',
    )
    question = models.TextField()
    resolved = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order', 'created_at']

    def __str__(self) -> str:
        return self.question[:60]


class StudySession(TimeStampedModel):
    """Completed daily Bible study log with the four core reflections."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='study_sessions',
    )
    date = models.DateField()
    passage = models.CharField(max_length=200)
    book_id = models.CharField(max_length=40, blank=True, default='')
    chapters_covered = models.JSONField(default=list, blank=True)
    duration_minutes = models.PositiveIntegerField(null=True, blank=True)
    timetable_entry = models.ForeignKey(
        TimetableEntry,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='study_sessions',
    )
    about_jehovah = models.TextField(blank=True, default='')
    bible_message = models.TextField(blank=True, default='')
    personal_application = models.TextField(blank=True, default='')
    helping_others = models.TextField(blank=True, default='')
    pre_study_responses = models.JSONField(default=list, blank=True)
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-date', '-created_at']
        indexes = [
            models.Index(fields=['user', '-date']),
        ]

    def __str__(self) -> str:
        return f'{self.date} - {self.passage}'


class StudyQuestion(TimeStampedModel):
    """Research question captured during or outside Bible study."""

    class Status(models.TextChoices):
        OPEN = 'open', 'Open'
        RESEARCHING = 'researching', 'Researching'
        ANSWERED = 'answered', 'Answered'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='study_questions',
    )
    question = models.TextField()
    reference = models.CharField(max_length=200, blank=True, default='')
    book_id = models.CharField(max_length=40, blank=True, default='')
    topic = models.CharField(max_length=150, default='General Study')
    linked_study = models.ForeignKey(
        StudySession,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='research_questions',
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.OPEN,
    )
    answer_notes = models.TextField(blank=True, default='')
    source_notes = models.TextField(blank=True, default='')
    answered_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'status']),
        ]

    def __str__(self) -> str:
        return self.question[:60]


class ReadingProgress(models.Model):
    """Tracks chapters read per Bible book within a specific round."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reading_progress',
    )
    reading_round = models.ForeignKey(
        ReadingRound,
        on_delete=models.CASCADE,
        related_name='progress_records',
    )
    book = models.ForeignKey(
        BibleBook,
        on_delete=models.PROTECT,
        related_name='progress_records',
    )
    chapters_read = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['reading_round', 'book'],
                name='unique_round_book_progress',
            )
        ]
        ordering = ['book__order']

    def __str__(self) -> str:
        return (
            f'{self.user} R{self.reading_round.round_number} '
            f'- {self.book_id} ({len(self.chapters_read)})'
        )


class SeizeTheDaySettings(TimeStampedModel):
    """Per-user configuration for the Seize the Day schedule & tracker."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='seize_the_day_settings',
    )
    tracker_title = models.CharField(max_length=120, default='Seize the Day')
    subtitle = models.CharField(
        max_length=160,
        default='Personal Morning Routine & Study Schedule',
    )
    daily_goal = models.CharField(
        max_length=255,
        default=(
            'Complete scheduled Bible study session '
            '(4:40–5:40 AM Mon–Sat • 7:15–7:45 AM Sun)'
        ),
    )
    tracker_start_date = models.DateField(default='2026-12-06')
    tracker_end_date = models.DateField(default='2027-12-31')

    class Meta:
        verbose_name_plural = 'Seize the Day settings'

    def __str__(self) -> str:
        return f'{self.user} - {self.tracker_title}'


class MorningRoutineItem(TimeStampedModel):
    """Editable block in the user's Monday–Saturday morning routine."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='morning_routine_items',
    )
    time_range = models.CharField(max_length=60)
    title = models.CharField(max_length=200)
    details = models.TextField(blank=True, default='')
    is_highlighted = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'created_at']
        indexes = [
            models.Index(fields=['user', 'order']),
        ]

    def __str__(self) -> str:
        return f'{self.time_range} - {self.title}'


class WeeklyStudySlot(TimeStampedModel):
    """Editable weekly Bible study allocation for one day of the week."""

    class DayOfWeek(models.IntegerChoices):
        MONDAY = 0, 'Monday'
        TUESDAY = 1, 'Tuesday'
        WEDNESDAY = 2, 'Wednesday'
        THURSDAY = 3, 'Thursday'
        FRIDAY = 4, 'Friday'
        SATURDAY = 5, 'Saturday'
        SUNDAY = 6, 'Sunday'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='weekly_study_slots',
    )
    day_of_week = models.PositiveSmallIntegerField(choices=DayOfWeek.choices)
    time_range = models.CharField(max_length=60)
    short_label = models.CharField(max_length=40)
    activity = models.CharField(max_length=250)
    current_material = models.CharField(max_length=250, blank=True, default='')
    notes = models.TextField(blank=True, default='')
    is_accent = models.BooleanField(default=False)

    class Meta:
        ordering = ['day_of_week']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'day_of_week'],
                name='unique_user_weekly_study_day',
            )
        ]

    def __str__(self) -> str:
        return f'{self.get_day_of_week_display()} - {self.activity}'


class RoutineRule(TimeStampedModel):
    """Non-negotiable habit shown under 'Rules of the Game'."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='routine_rules',
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default='')
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'created_at']
        indexes = [
            models.Index(fields=['user', 'order']),
        ]

    def __str__(self) -> str:
        return self.title


class DailyStudyCheck(TimeStampedModel):
    """Daily check-off and optional override for the Study Tracker grid."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='daily_study_checks',
    )
    date = models.DateField()
    completed = models.BooleanField(default=False)
    activity_override = models.CharField(
        max_length=200,
        blank=True,
        default='',
    )
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['date']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'date'],
                name='unique_user_daily_study_check',
            )
        ]
        indexes = [
            models.Index(fields=['user', 'date']),
        ]

    def __str__(self) -> str:
        mark = 'Done' if self.completed else 'Pending'
        return f'{self.date} ({mark})'
