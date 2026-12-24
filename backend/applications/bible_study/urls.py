"""URL routes for the Berean Study Log API."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    BibleBookListView,
    CompleteRoundAndResetView,
    DailyCheckDetailView,
    DailyCheckToggleView,
    DashboardView,
    ExportSnapshotView,
    MorningRoutineItemViewSet,
    ProgressBookDetailView,
    ProgressMapView,
    ProgressToggleChapterView,
    ReadingRoundDetailView,
    ReadingRoundListView,
    RoutineRuleViewSet,
    SeizeTheDayOverviewView,
    SeizeTheDaySettingsView,
    StudyQuestionViewSet,
    StudySessionViewSet,
    StudyTopicViewSet,
    TimetableEntryViewSet,
    WeeklyStudySlotViewSet,
)

app_name = 'bible_study'

router = DefaultRouter()
router.register('studies', StudySessionViewSet, basename='study-session')
router.register('topics', StudyTopicViewSet, basename='study-topic')
router.register('questions', StudyQuestionViewSet, basename='study-question')
router.register('timetable', TimetableEntryViewSet, basename='timetable-entry')
router.register(
    'seize-the-day/morning-routine',
    MorningRoutineItemViewSet,
    basename='morning-routine',
)
router.register(
    'seize-the-day/weekly-slots',
    WeeklyStudySlotViewSet,
    basename='weekly-slot',
)
router.register(
    'seize-the-day/rules',
    RoutineRuleViewSet,
    basename='routine-rule',
)

urlpatterns = [
    path('books/', BibleBookListView.as_view(), name='bible-books'),
    path('dashboard/', DashboardView.as_view(), name='dashboard'),
    path(
        'seize-the-day/',
        SeizeTheDayOverviewView.as_view(),
        name='seize-the-day',
    ),
    path(
        'seize-the-day/settings/',
        SeizeTheDaySettingsView.as_view(),
        name='seize-the-day-settings',
    ),
    path(
        'seize-the-day/tracker/toggle/',
        DailyCheckToggleView.as_view(),
        name='seize-the-day-toggle',
    ),
    path(
        'seize-the-day/tracker/<str:check_date>/',
        DailyCheckDetailView.as_view(),
        name='seize-the-day-check-detail',
    ),
    path('rounds/', ReadingRoundListView.as_view(), name='rounds-list'),
    path(
        'rounds/complete-and-reset/',
        CompleteRoundAndResetView.as_view(),
        name='rounds-complete-and-reset',
    ),
    path(
        'rounds/<uuid:round_id>/',
        ReadingRoundDetailView.as_view(),
        name='rounds-detail',
    ),
    path('progress/', ProgressMapView.as_view(), name='progress-map'),
    path(
        'progress/<str:book_id>/',
        ProgressBookDetailView.as_view(),
        name='progress-book',
    ),
    path(
        'progress/<str:book_id>/toggle/',
        ProgressToggleChapterView.as_view(),
        name='progress-toggle',
    ),
    path('export/', ExportSnapshotView.as_view(), name='export-snapshot'),
    path('', include(router.urls)),
]
