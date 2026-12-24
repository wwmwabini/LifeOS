"""DRF views for the Berean Study Log API."""

from datetime import date

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.permissions.drf import IsOwner

from .constants import BIBLE_BOOK_CHAPTERS
from .models import (
    BibleBook,
    DailyStudyCheck,
    MorningRoutineItem,
    PrepQuestion,
    ReadingRound,
    RoutineRule,
    StudyQuestion,
    StudySession,
    StudyTopic,
    TimetableEntry,
    WeeklyStudySlot,
)
from .serializers import (
    BibleBookSerializer,
    ChaptersUpdateSerializer,
    CompleteRoundSerializer,
    DailyStudyCheckSerializer,
    MorningRoutineItemSerializer,
    PrepQuestionSerializer,
    ReadingRoundSerializer,
    RoutineRuleSerializer,
    SeizeTheDaySettingsSerializer,
    StudyQuestionSerializer,
    StudySessionSerializer,
    StudyTopicSerializer,
    TimetableEntrySerializer,
    ToggleChapterSerializer,
    ToggleDailyCheckSerializer,
    WeeklyStudySlotSerializer,
)
from .services import (
    complete_round_and_start_next,
    ensure_seize_the_day_defaults,
    get_or_create_active_round,
    get_progress_map,
    seed_bible_books,
    set_book_chapters_read,
    sync_round_chapter_count,
    toggle_chapter_read,
    toggle_daily_study_check,
    unlink_study_from_timetable,
)


class _UserOwnedModelViewSet(viewsets.ModelViewSet):
    """Base ViewSet isolating all records to the authenticated owner."""

    permission_classes = (permissions.IsAuthenticated, IsOwner)

    def perform_create(self, serializer) -> None:
        serializer.save(user=self.request.user)


class BibleBookListView(APIView):
    """Return the canonical list of all 66 Bible books."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, _request: Request) -> Response:
        books = BibleBook.objects.all()
        if books.count() < len(BIBLE_BOOK_CHAPTERS):
            seed_bible_books()
            books = BibleBook.objects.all()
        return Response(BibleBookSerializer(books, many=True).data)


class StudySessionViewSet(_UserOwnedModelViewSet):
    """CRUD API for daily Bible study sessions and core reflections."""

    serializer_class = StudySessionSerializer
    filterset_fields = ('book_id', 'date')
    search_fields = (
        'passage',
        'notes',
        'about_jehovah',
        'bible_message',
        'personal_application',
        'helping_others',
    )
    ordering_fields = ('date', 'created_at', 'updated_at')

    def get_queryset(self):
        return (
            StudySession.objects.filter(user=self.request.user)
            .select_related('timetable_entry')
        )

    def perform_destroy(self, instance: StudySession) -> None:
        unlink_study_from_timetable(instance)
        instance.delete()


class StudyTopicViewSet(_UserOwnedModelViewSet):
    """CRUD API for deep-dive topical Bible studies."""

    serializer_class = StudyTopicSerializer
    filterset_fields = ('status', 'category')
    search_fields = ('title', 'category', 'key_scriptures', 'summary')
    ordering_fields = ('created_at', 'updated_at', 'title')

    def get_queryset(self):
        return StudyTopic.objects.filter(user=self.request.user)


class StudyQuestionViewSet(_UserOwnedModelViewSet):
    """CRUD API for research questions."""

    serializer_class = StudyQuestionSerializer
    filterset_fields = ('status', 'book_id', 'topic')
    search_fields = ('question', 'reference', 'topic', 'answer_notes')
    ordering_fields = ('created_at', 'updated_at', 'answered_at')

    def get_queryset(self):
        return StudyQuestion.objects.filter(user=self.request.user)


class TimetableEntryViewSet(_UserOwnedModelViewSet):
    """CRUD API for scheduled study entries and their prep questions."""

    serializer_class = TimetableEntrySerializer
    filterset_fields = ('completed', 'book_id', 'scheduled_date')
    search_fields = ('passage', 'topic_title', 'prep_notes')
    ordering_fields = ('scheduled_date', 'created_at')

    def get_queryset(self):
        return (
            TimetableEntry.objects.filter(user=self.request.user)
            .prefetch_related('prep_questions')
        )

    @action(detail=True, methods=['post'], url_path='prep-questions')
    def add_prep_question(self, request: Request, pk=None) -> Response:
        """Append a pre-study question to a timetable entry."""
        entry = self.get_object()
        serializer = PrepQuestionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        question_text = serializer.validated_data['question'].strip()
        if not question_text:
            return Response(
                {'question': ['Question text cannot be blank.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        next_order = entry.prep_questions.count()
        prep_question = PrepQuestion.objects.create(
            timetable_entry=entry,
            question=question_text,
            resolved=serializer.validated_data.get('resolved', False),
            order=next_order,
        )
        return Response(
            PrepQuestionSerializer(prep_question).data,
            status=status.HTTP_201_CREATED,
        )

    @action(
        detail=True,
        methods=['delete'],
        url_path=r'prep-questions/(?P<pq_id>[^/.]+)',
    )
    def remove_prep_question(
        self,
        _request: Request,
        pk=None,
        pq_id: str = '',
    ) -> Response:
        """Delete a pre-study question belonging to a timetable entry."""
        entry = self.get_object()
        prep_question = get_object_or_404(
            PrepQuestion,
            id=pq_id,
            timetable_entry=entry,
        )
        prep_question.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ReadingRoundListView(APIView):
    """List all Bible reading rounds (active and completed history)."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request: Request) -> Response:
        active = get_or_create_active_round(request.user)
        sync_round_chapter_count(active)
        rounds = ReadingRound.objects.filter(user=request.user)
        return Response(ReadingRoundSerializer(rounds, many=True).data)


class ReadingRoundDetailView(APIView):
    """Retrieve or update metadata (start date, notes) on a round."""

    permission_classes = (permissions.IsAuthenticated, IsOwner)

    def _get_round(self, request: Request, round_id: str) -> ReadingRound:
        obj = get_object_or_404(ReadingRound, id=round_id, user=request.user)
        self.check_object_permissions(request, obj)
        return obj

    def get(self, request: Request, round_id: str) -> Response:
        reading_round = self._get_round(request, round_id)
        return Response(ReadingRoundSerializer(reading_round).data)

    def patch(self, request: Request, round_id: str) -> Response:
        reading_round = self._get_round(request, round_id)
        serializer = ReadingRoundSerializer(
            reading_round,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class CompleteRoundAndResetView(APIView):
    """Archive the active reading round and start a fresh next round."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request: Request) -> Response:
        serializer = CompleteRoundSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            completed_round, next_round = complete_round_and_start_next(
                request.user,
                notes=serializer.validated_data.get('notes', ''),
                force=serializer.validated_data.get('force', False),
            )
        except ValueError as exc:
            return Response(
                {'detail': str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        rounds = ReadingRound.objects.filter(user=request.user)
        return Response(
            {
                'completed_round': ReadingRoundSerializer(
                    completed_round
                ).data,
                'active_round': ReadingRoundSerializer(next_round).data,
                'rounds': ReadingRoundSerializer(rounds, many=True).data,
                'progress': {},
            },
            status=status.HTTP_200_OK,
        )


class ProgressMapView(APIView):
    """Return the user's Bible reading progress map for the active round."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request: Request) -> Response:
        return Response(get_progress_map(request.user))


class ProgressBookDetailView(APIView):
    """Replace all read chapters for a single Bible book."""

    permission_classes = (permissions.IsAuthenticated,)

    def put(self, request: Request, book_id: str) -> Response:
        if book_id not in BIBLE_BOOK_CHAPTERS:
            return Response(
                {'detail': f'Unknown Bible book id: {book_id}.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        serializer = ChaptersUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            chapters = set_book_chapters_read(
                request.user,
                book_id,
                serializer.validated_data['chapters'],
            )
        except ValueError as exc:
            return Response(
                {'chapters': [str(exc)]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        active = get_or_create_active_round(request.user)
        return Response(
            {
                'book_id': book_id,
                'chapters': chapters,
                'chapters_completed': active.chapters_completed,
            }
        )


class ProgressToggleChapterView(APIView):
    """Toggle a single chapter read/unread for a given Bible book."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request: Request, book_id: str) -> Response:
        if book_id not in BIBLE_BOOK_CHAPTERS:
            return Response(
                {'detail': f'Unknown Bible book id: {book_id}.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        serializer = ToggleChapterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            chapters = toggle_chapter_read(
                request.user,
                book_id,
                serializer.validated_data['chapter'],
            )
        except ValueError as exc:
            return Response(
                {'chapter': [str(exc)]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        active = get_or_create_active_round(request.user)
        return Response(
            {
                'book_id': book_id,
                'chapters': chapters,
                'chapters_completed': active.chapters_completed,
            }
        )


def _serialize_dashboard_payload(user, request: Request) -> dict:
    """Assemble the complete Berean Study Log state for a user."""
    context = {'request': request}
    books = BibleBook.objects.all()
    if books.count() < len(BIBLE_BOOK_CHAPTERS):
        seed_bible_books()
        books = BibleBook.objects.all()

    active_round = get_or_create_active_round(user)
    sync_round_chapter_count(active_round)
    rounds = ReadingRound.objects.filter(user=user)

    studies = StudySession.objects.filter(user=user).select_related(
        'timetable_entry'
    )
    topics = StudyTopic.objects.filter(user=user)
    questions = StudyQuestion.objects.filter(user=user)
    timetable = TimetableEntry.objects.filter(user=user).prefetch_related(
        'prep_questions'
    )
    return {
        'books': BibleBookSerializer(books, many=True).data,
        'active_round': ReadingRoundSerializer(active_round).data,
        'rounds': ReadingRoundSerializer(rounds, many=True).data,
        'studies': StudySessionSerializer(
            studies,
            many=True,
            context=context,
        ).data,
        'topics': StudyTopicSerializer(
            topics,
            many=True,
            context=context,
        ).data,
        'questions': StudyQuestionSerializer(
            questions,
            many=True,
            context=context,
        ).data,
        'timetable': TimetableEntrySerializer(
            timetable,
            many=True,
            context=context,
        ).data,
        'progress': get_progress_map(user, active_round),
    }


class DashboardView(APIView):
    """Fetch all Berean Study Log collections in a single request."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request: Request) -> Response:
        return Response(_serialize_dashboard_payload(request.user, request))


class ExportSnapshotView(APIView):
    """Return a versioned JSON backup snapshot for the current user."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request: Request) -> Response:
        payload = _serialize_dashboard_payload(request.user, request)
        return Response(
            {
                'exported_at': timezone.now().isoformat(),
                'schema_version': 3,
                **payload,
            }
        )


def _serialize_seize_the_day(user) -> dict:
    """Assemble the complete Seize the Day payload for a user."""
    settings_obj = ensure_seize_the_day_defaults(user)
    routine = MorningRoutineItem.objects.filter(user=user)
    slots = WeeklyStudySlot.objects.filter(user=user)
    rules = RoutineRule.objects.filter(user=user)
    checks = DailyStudyCheck.objects.filter(user=user)
    return {
        'settings': SeizeTheDaySettingsSerializer(settings_obj).data,
        'morning_routine': MorningRoutineItemSerializer(
            routine,
            many=True,
        ).data,
        'weekly_slots': WeeklyStudySlotSerializer(slots, many=True).data,
        'rules': RoutineRuleSerializer(rules, many=True).data,
        'checks': DailyStudyCheckSerializer(checks, many=True).data,
    }


class SeizeTheDayOverviewView(APIView):
    """Return settings, morning routine, weekly slots, rules, and checks."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request: Request) -> Response:
        return Response(_serialize_seize_the_day(request.user))


class SeizeTheDaySettingsView(APIView):
    """Retrieve or update Seize the Day tracker title, goal, and dates."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request: Request) -> Response:
        settings_obj = ensure_seize_the_day_defaults(request.user)
        return Response(SeizeTheDaySettingsSerializer(settings_obj).data)

    def patch(self, request: Request) -> Response:
        settings_obj = ensure_seize_the_day_defaults(request.user)
        serializer = SeizeTheDaySettingsSerializer(
            settings_obj,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class MorningRoutineItemViewSet(_UserOwnedModelViewSet):
    """CRUD API for Monday–Saturday morning routine blocks."""

    serializer_class = MorningRoutineItemSerializer

    def get_queryset(self):
        ensure_seize_the_day_defaults(self.request.user)
        return MorningRoutineItem.objects.filter(user=self.request.user)


class WeeklyStudySlotViewSet(_UserOwnedModelViewSet):
    """List and update the seven daily slots of the weekly study schedule."""

    serializer_class = WeeklyStudySlotSerializer
    http_method_names = ('get', 'patch', 'head', 'options')

    def get_queryset(self):
        ensure_seize_the_day_defaults(self.request.user)
        return WeeklyStudySlot.objects.filter(user=self.request.user)


class RoutineRuleViewSet(_UserOwnedModelViewSet):
    """CRUD API for 'Rules of the Game' non-negotiable habits."""

    serializer_class = RoutineRuleSerializer

    def get_queryset(self):
        ensure_seize_the_day_defaults(self.request.user)
        return RoutineRule.objects.filter(user=self.request.user)


class DailyCheckToggleView(APIView):
    """Toggle completed state for a single Study Tracker calendar day."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request: Request) -> Response:
        serializer = ToggleDailyCheckSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = toggle_daily_study_check(
            request.user,
            serializer.validated_data['date'],
        )
        return Response(DailyStudyCheckSerializer(record).data)


class DailyCheckDetailView(APIView):
    """Update notes, activity override, or completion for a specific date."""

    permission_classes = (permissions.IsAuthenticated,)

    def patch(self, request: Request, check_date: str) -> Response:
        try:
            parsed_date = date.fromisoformat(check_date)
        except ValueError:
            return Response(
                {'detail': 'Invalid date format. Use YYYY-MM-DD.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        record, _ = DailyStudyCheck.objects.get_or_create(
            user=request.user,
            date=parsed_date,
            defaults={'completed': False},
        )
        serializer = DailyStudyCheckSerializer(
            record,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
