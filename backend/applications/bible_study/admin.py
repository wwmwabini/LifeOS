"""Django admin registrations for Berean Study Log models."""

from django.contrib import admin

from .models import (
    BibleBook,
    DailyStudyCheck,
    MorningRoutineItem,
    PrepQuestion,
    ReadingProgress,
    ReadingRound,
    RoutineRule,
    SeizeTheDaySettings,
    StudyQuestion,
    StudySession,
    StudyTopic,
    TimetableEntry,
    WeeklyStudySlot,
)


@admin.register(BibleBook)
class BibleBookAdmin(admin.ModelAdmin):
    list_display = ('order', 'name', 'short_name', 'chapters', 'testament')
    list_filter = ('testament', 'category')
    search_fields = ('name', 'short_name', 'id')
    ordering = ('order',)


@admin.register(ReadingRound)
class ReadingRoundAdmin(admin.ModelAdmin):
    list_display = (
        'user',
        'round_number',
        'is_active',
        'chapters_completed',
        'total_chapters',
        'started_at',
        'completed_at',
    )
    list_filter = ('is_active',)
    search_fields = ('user__email', 'notes')


class PrepQuestionInline(admin.TabularInline):
    """Inline editor for pre-study questions inside a timetable entry."""

    model = PrepQuestion
    extra = 0


@admin.register(TimetableEntry)
class TimetableEntryAdmin(admin.ModelAdmin):
    list_display = (
        'scheduled_date',
        'passage',
        'topic_title',
        'user',
        'completed',
    )
    list_filter = ('completed', 'scheduled_date')
    search_fields = ('passage', 'topic_title', 'user__email')
    inlines = (PrepQuestionInline,)


@admin.register(StudySession)
class StudySessionAdmin(admin.ModelAdmin):
    list_display = ('date', 'passage', 'user', 'duration_minutes')
    list_filter = ('date', 'book_id')
    search_fields = ('passage', 'notes', 'user__email')


@admin.register(StudyTopic)
class StudyTopicAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'status', 'user', 'updated_at')
    list_filter = ('status', 'category')
    search_fields = ('title', 'key_scriptures', 'user__email')


@admin.register(StudyQuestion)
class StudyQuestionAdmin(admin.ModelAdmin):
    list_display = ('reference', 'topic', 'status', 'user', 'created_at')
    list_filter = ('status', 'topic')
    search_fields = ('question', 'reference', 'user__email')


@admin.register(ReadingProgress)
class ReadingProgressAdmin(admin.ModelAdmin):
    list_display = ('user', 'reading_round', 'book', 'updated_at')
    list_filter = ('book__testament', 'reading_round__round_number')
    search_fields = ('book__name', 'user__email')


@admin.register(SeizeTheDaySettings)
class SeizeTheDaySettingsAdmin(admin.ModelAdmin):
    list_display = (
        'user',
        'tracker_title',
        'tracker_start_date',
        'tracker_end_date',
    )


@admin.register(MorningRoutineItem)
class MorningRoutineItemAdmin(admin.ModelAdmin):
    list_display = ('user', 'order', 'time_range', 'title', 'is_highlighted')
    list_filter = ('is_highlighted',)
    ordering = ('user', 'order')


@admin.register(WeeklyStudySlot)
class WeeklyStudySlotAdmin(admin.ModelAdmin):
    list_display = (
        'user',
        'day_of_week',
        'time_range',
        'short_label',
        'current_material',
    )
    ordering = ('user', 'day_of_week')


@admin.register(RoutineRule)
class RoutineRuleAdmin(admin.ModelAdmin):
    list_display = ('user', 'order', 'title')
    ordering = ('user', 'order')


@admin.register(DailyStudyCheck)
class DailyStudyCheckAdmin(admin.ModelAdmin):
    list_display = ('user', 'date', 'completed', 'activity_override')
    list_filter = ('completed', 'date')
