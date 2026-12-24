"""Root URL configuration for the LifeOS backend API."""

from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, JsonResponse
from django.urls import include, path, re_path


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

INDEX = settings.FRONTEND_DIST / 'index.html'


def frontend(_request):
    """Serve the React app for its own page addresses."""
    return FileResponse(INDEX.open('rb'), content_type='text/html')


if INDEX.is_file():
    urlpatterns.append(
        re_path(r'^(?!api/|admin/|static/|assets/).*$', frontend)
    )
