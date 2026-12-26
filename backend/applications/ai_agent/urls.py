"""URL routes for the AI Assistant API."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AgentRunViewSet,
    AgentViewSet,
    KeyCheckView,
    MemoryStoreViewSet,
    ModelListView,
    OptionCatalogueView,
    PrepareStudyTopicView,
    SettingsView,
    StudyPackViewSet,
    ToolCategoryViewSet,
    ToolViewSet,
)

app_name = 'ai_agent'

router = DefaultRouter()
router.register('agents', AgentViewSet, basename='agent')
router.register('tools', ToolViewSet, basename='tool')
router.register(
    'tool-categories', ToolCategoryViewSet, basename='tool-category'
)
router.register('memories', MemoryStoreViewSet, basename='memory')
router.register('runs', AgentRunViewSet, basename='run')
router.register('study-packs', StudyPackViewSet, basename='study-pack')

urlpatterns = [
    path('settings/', SettingsView.as_view(), name='settings'),
    path('options/', OptionCatalogueView.as_view(), name='options'),
    path('models/', ModelListView.as_view(), name='models'),
    path('check-key/', KeyCheckView.as_view(), name='check-key'),
    path('prepare-study/', PrepareStudyTopicView.as_view(), name='prepare-study'),
    path('', include(router.urls)),
]
