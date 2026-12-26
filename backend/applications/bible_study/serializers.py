"""DRF serializers for the Berean Study Log API."""

from django.utils import timezone
from rest_framework import serializers

from .constants import BIBLE_BOOK_CHAPTERS, normalize_chapters
from .models import (
    BibleBook,
    DailyStudyCheck,
    MorningRoutineItem,
    PrepQuestion,
    ReadingRound,
    RoutineRule,
    SeizeTheDaySettings,
    StudyQuestion,
    StudySession,
    StudyTopic,
    TimetableEntry,
    WeeklyStudySlot,
)
from .services import link_study_to_timetable, merge_chapters_read


def _validate_book_id(value: str) -> str:
    """Allow empty string or a valid canonical Bible book slug."""
    if value and value not in BIBLE_BOOK_CHAPTERS:
        raise serializers.ValidationError(f'Unknown Bible book id: {value}.')
    return value


class BibleBookSerializer(serializers.ModelSerializer):
    """Public serializer for canonical Bible book reference entries."""

    class Meta:
        model = BibleBook
        fields = (
            'id',
            'order',
            'name',
            'short_name',
            'chapters',
            'testament',
            'category',
        )


class ReadingRoundSerializer(serializers.ModelSerializer):
    """Serializer for active and completed lifetime Bible reading rounds."""

    duration_days = serializers.SerializerMethodField()

    class Meta:
        model = ReadingRound
        fields = (
            'id',
            'round_number',
            'started_at',
            'completed_at',
            'is_active',
            'chapters_completed',
            'total_chapters',
            'duration_days',
            'notes',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'round_number',
            'completed_at',
            'is_active',
            'chapters_completed',
            'total_chapters',
            'duration_days',
            'created_at',
            'updated_at',
        )

    def get_duration_days(self, obj: ReadingRound) -> int:
        end_date = obj.completed_at or timezone.localdate()
        delta = (end_date - obj.started_at).days + 1
        return max(delta, 1)


class CompleteRoundSerializer(serializers.Serializer):
    """Payload to finish the active round and begin the next one."""

    notes = serializers.CharField(
        required=False,
        allow_blank=True,
        default='',
    )
    force = serializers.BooleanField(required=False, default=False)


class PrepQuestionSerializer(serializers.ModelSerializer):
    """Serializer for pre-study questions attached to a timetable entry."""

    class Meta:
        model = PrepQuestion
        fields = ('id', 'question', 'resolved', 'order', 'created_at')
        read_only_fields = ('id', 'created_at')


class TimetableEntrySerializer(serializers.ModelSerializer):
    """Serializer for scheduled Bible study timetable entries."""

    prep_questions = PrepQuestionSerializer(many=True, read_only=True)
    linked_study_id = serializers.PrimaryKeyRelatedField(
        source='linked_study',
        queryset=StudySession.objects.all(),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = TimetableEntry
        fields = (
            'id',
            'scheduled_date',
            'passage',
            'book_id',
            'chapters_planned',
            'topic_title',
            'prep_notes',
            'prep_questions',
            'completed',
            'linked_study_id',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')

    def validate_book_id(self, value: str) -> str:
        return _validate_book_id(value)

    def validate_linked_study_id(self, value):
        request = self.context.get('request')
        if value and request and value.user_id != request.user.id:
            raise serializers.ValidationError(
                'Referenced study session does not belong to you.'
            )
        return value

    def validate(self, attrs: dict) -> dict:
        book_id = attrs.get(
            'book_id',
            getattr(self.instance, 'book_id', ''),
        )
        chapters = attrs.get('chapters_planned')
        if chapters is not None:
            try:
                attrs['chapters_planned'] = normalize_chapters(
                    chapters,
                    book_id or None,
                )
            except ValueError as exc:
                raise serializers.ValidationError(
                    {'chapters_planned': str(exc)}
                ) from exc
        return attrs


class StudySessionSerializer(serializers.ModelSerializer):
    """Serializer for logged Bible study sessions and core reflections."""

    timetable_id = serializers.PrimaryKeyRelatedField(
        source='timetable_entry',
        queryset=TimetableEntry.objects.all(),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = StudySession
        fields = (
            'id',
            'date',
            'passage',
            'book_id',
            'chapters_covered',
            'duration_minutes',
            'timetable_id',
            'about_jehovah',
            'bible_message',
            'personal_application',
            'helping_others',
            'pre_study_responses',
            'notes',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')

    def validate_book_id(self, value: str) -> str:
        return _validate_book_id(value)

    def validate_timetable_id(self, value):
        request = self.context.get('request')
        if value and request and value.user_id != request.user.id:
            raise serializers.ValidationError(
                'Referenced timetable entry does not belong to you.'
            )
        return value

    def validate(self, attrs: dict) -> dict:
        book_id = attrs.get(
            'book_id',
            getattr(self.instance, 'book_id', ''),
        )
        chapters = attrs.get('chapters_covered')
        if chapters is not None:
            try:
                attrs['chapters_covered'] = normalize_chapters(
                    chapters,
                    book_id or None,
                )
            except ValueError as exc:
                raise serializers.ValidationError(
                    {'chapters_covered': str(exc)}
                ) from exc
        return attrs

    def create(self, validated_data: dict) -> StudySession:
        study = super().create(validated_data)
        self._apply_side_effects(study)
        return study

    def update(
        self,
        instance: StudySession,
        validated_data: dict,
    ) -> StudySession:
        study = super().update(instance, validated_data)
        self._apply_side_effects(study)
        return study

    @staticmethod
    def _apply_side_effects(study: StudySession) -> None:
        if study.timetable_entry is not None:
            link_study_to_timetable(study, study.timetable_entry)
        if study.book_id and study.chapters_covered:
            merge_chapters_read(
                study.user,
                study.book_id,
                study.chapters_covered,
            )


class StudyQuestionSerializer(serializers.ModelSerializer):
    """Serializer for study research questions."""

    linked_study_id = serializers.PrimaryKeyRelatedField(
        source='linked_study',
        queryset=StudySession.objects.all(),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = StudyQuestion
        fields = (
            'id',
            'question',
            'reference',
            'book_id',
            'topic',
            'linked_study_id',
            'status',
            'answer_notes',
            'source_notes',
            'answered_at',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'answered_at', 'created_at', 'updated_at')

    def validate_book_id(self, value: str) -> str:
        return _validate_book_id(value)

    def validate_linked_study_id(self, value):
        request = self.context.get('request')
        if value and request and value.user_id != request.user.id:
            raise serializers.ValidationError(
                'Referenced study session does not belong to you.'
            )
        return value

    def create(self, validated_data: dict) -> StudyQuestion:
        if validated_data.get('status') == StudyQuestion.Status.ANSWERED:
            validated_data['answered_at'] = timezone.now()
        return super().create(validated_data)

    def update(
        self,
        instance: StudyQuestion,
        validated_data: dict,
    ) -> StudyQuestion:
        new_status = validated_data.get('status')
        if new_status == StudyQuestion.Status.ANSWERED:
            if not instance.answered_at:
                validated_data['answered_at'] = timezone.now()
        elif new_status is not None:
            validated_data['answered_at'] = None
        return super().update(instance, validated_data)


class StudyTopicSerializer(serializers.ModelSerializer):
    """Serializer for deep-dive topical Bible studies."""

    class Meta:
        model = StudyTopic
        fields = (
            'id',
            'title',
            'category',
            'key_scriptures',
            'status',
            'summary',
            'reasoning',
            'guiding_questions',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')

    def validate_guiding_questions(self, value) -> list[str]:
        if not isinstance(value, list):
            raise serializers.ValidationError('Must be a list of strings.')
        return [str(q).strip() for q in value if str(q).strip()]


class ChaptersUpdateSerializer(serializers.Serializer):
    """Payload for setting read chapters on a Bible book."""

    chapters = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=True,
    )


class ToggleChapterSerializer(serializers.Serializer):
    """Payload for toggling a single chapter's read status."""

    chapter = serializers.IntegerField(min_value=1)


class SeizeTheDaySettingsSerializer(serializers.ModelSerializer):
    """Serializer for per-user Seize the Day header and date-range settings."""

    class Meta:
        model = SeizeTheDaySettings
        fields = (
            'id',
            'tracker_title',
            'subtitle',
            'daily_goal',
            'tracker_start_date',
            'tracker_end_date',
            'updated_at',
        )
        read_only_fields = ('id', 'updated_at')

    def validate(self, attrs: dict) -> dict:
        start = attrs.get(
            'tracker_start_date',
            getattr(self.instance, 'tracker_start_date', None),
        )
        end = attrs.get(
            'tracker_end_date',
            getattr(self.instance, 'tracker_end_date', None),
        )
        if start and end and end < start:
            raise serializers.ValidationError(
                {'tracker_end_date': 'End date must be on or after start.'}
            )
        return attrs


class MorningRoutineItemSerializer(serializers.ModelSerializer):
    """Serializer for editable Monday–Saturday morning routine rows."""

    class Meta:
        model = MorningRoutineItem
        fields = (
            'id',
            'time_range',
            'title',
            'details',
            'is_highlighted',
            'order',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')


class WeeklyStudySlotSerializer(serializers.ModelSerializer):
    """Serializer for each weekday's Bible study allocation."""

    day_name = serializers.CharField(
        source='get_day_of_week_display',
        read_only=True,
    )

    class Meta:
        model = WeeklyStudySlot
        fields = (
            'id',
            'day_of_week',
            'day_name',
            'time_range',
            'short_label',
            'activity',
            'current_material',
            'notes',
            'is_accent',
            'updated_at',
        )
        read_only_fields = ('id', 'day_of_week', 'day_name', 'updated_at')


class RoutineRuleSerializer(serializers.ModelSerializer):
    """Serializer for editable 'Rules of the Game' habits."""

    class Meta:
        model = RoutineRule
        fields = (
            'id',
            'title',
            'description',
            'order',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')


class DailyStudyCheckSerializer(serializers.ModelSerializer):
    """Serializer for Study Tracker daily check-off records."""

    class Meta:
        model = DailyStudyCheck
        fields = (
            'id',
            'date',
            'completed',
            'activity_override',
            'notes',
            'updated_at',
        )
        read_only_fields = ('id', 'date', 'updated_at')


class ToggleDailyCheckSerializer(serializers.Serializer):
    """Payload for toggling completion of a single calendar date."""

    date = serializers.DateField()
