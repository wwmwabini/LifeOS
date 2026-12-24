"""Root URL configuration for the LifeOS backend API."""

from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health_check(_request):
    """Lightweight liveness endpoint."""
    return JsonResponse({'status': 'ok', 'service': 'lifeos-api'})


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/health/', health_check, name='health-check'),
    path('api/v1/auth/', include('core.accounts.urls')),
    path('api/v1/bible-study/', include('applications.bible_study.urls')),
    path('api/v1/ai-agent/', include('applications.ai_agent.urls')),
]
