"""
Django settings for LifeOS backend.

Environment variables can be supplied via a `.env` file in `backend/`.
See `.env.example` for supported configuration keys.
"""

import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / '.env')


def _get_bool(name: str, default: bool = False) -> bool:
    """Parse a boolean environment variable."""
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {'1', 'true', 'yes', 'on'}


def _get_list(name: str, default: list[str]) -> list[str]:
    """Parse a comma-separated environment variable into a list."""
    value = os.getenv(name)
    if not value:
        return default
    return [item.strip() for item in value.split(',') if item.strip()]


# ---------------------------------------------------------------------------
# Security & Core
# ---------------------------------------------------------------------------
SECRET_KEY = os.getenv(
    'DJANGO_SECRET_KEY',
    'django-insecure-dev-only-change-me-in-production-lifeos-2026',
)
DEBUG = _get_bool('DJANGO_DEBUG', default=True)
ALLOWED_HOSTS = _get_list('DJANGO_ALLOWED_HOSTS', ['localhost', '127.0.0.1'])

AUTH_USER_MODEL = 'accounts.User'

# ---------------------------------------------------------------------------
# Application Definition
# ---------------------------------------------------------------------------
DJANGO_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
]

THIRD_PARTY_APPS = [
    'corsheaders',
    'rest_framework',
    'rest_framework_simplejwt.token_blacklist',
    'django_filters',
    'django_celery_beat',
]

LOCAL_APPS = [
    'core.accounts',
    'core.permissions',
    'core.notifications',
    'applications.bible_study',
    'applications.ai_agent',
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'
ASGI_APPLICATION = 'config.asgi.application'

# ---------------------------------------------------------------------------
# Database
# ---------------------------------------------------------------------------
DATABASES = {
    'default': {
        'ENGINE': os.getenv('DB_ENGINE', 'django.db.backends.sqlite3'),
        'NAME': os.getenv('DB_NAME') or str(BASE_DIR / 'db.sqlite3'),
        # Used by server databases such as PostgreSQL; SQLite ignores them.
        'USER': os.getenv('DB_USER', ''),
        'PASSWORD': os.getenv('DB_PASSWORD', ''),
        'HOST': os.getenv('DB_HOST', ''),
        'PORT': os.getenv('DB_PORT', ''),
        'CONN_MAX_AGE': int(os.getenv('DB_CONN_MAX_AGE') or 0),
        'CONN_HEALTH_CHECKS': True,
    }
}

# ---------------------------------------------------------------------------
# Password Validation
# ---------------------------------------------------------------------------
AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': (
            'django.contrib.auth.password_validation.'
            'UserAttributeSimilarityValidator'
        ),
    },
    {
        'NAME': (
            'django.contrib.auth.password_validation.'
            'MinimumLengthValidator'
        ),
    },
    {
        'NAME': (
            'django.contrib.auth.password_validation.'
            'CommonPasswordValidator'
        ),
    },
    {
        'NAME': (
            'django.contrib.auth.password_validation.'
            'NumericPasswordValidator'
        ),
    },
]

# ---------------------------------------------------------------------------
# Internationalization & Static Files
# ---------------------------------------------------------------------------
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
# Filled by `collectstatic` and served by WhiteNoise.
STATIC_ROOT = BASE_DIR / 'staticfiles'
# The built React app, present in the Docker image.
FRONTEND_DIST = BASE_DIR / 'frontend_dist'
if FRONTEND_DIST.is_dir():
    WHITENOISE_ROOT = FRONTEND_DIST
    WHITENOISE_INDEX_FILE = True

# ---------------------------------------------------------------------------
# Behind a TLS-terminating proxy or ingress
# ---------------------------------------------------------------------------
CSRF_TRUSTED_ORIGINS = _get_list('CSRF_TRUSTED_ORIGINS', [])
# Only enable when the proxy always overwrites X-Forwarded-Proto.
if _get_bool('DJANGO_BEHIND_HTTPS_PROXY'):
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# ---------------------------------------------------------------------------
# Email
# ---------------------------------------------------------------------------
# Real mail is sent once EMAIL_HOST is set; otherwise it prints to the console.
if os.getenv('EMAIL_HOST'):
    MAILERS = {
        'default': {
            'BACKEND': 'django.core.mail.backends.smtp.EmailBackend',
            'OPTIONS': {
                'host': os.getenv('EMAIL_HOST'),
                'port': int(os.getenv('EMAIL_PORT', '587')),
                'username': os.getenv('EMAIL_HOST_USER', ''),
                'password': os.getenv('EMAIL_HOST_PASSWORD', ''),
                'use_tls': _get_bool('EMAIL_USE_TLS', default=True),
                'timeout': 30,
            },
        },
    }
else:
    MAILERS = {
        'default': {
            'BACKEND': 'django.core.mail.backends.console.EmailBackend',
        },
    }
DEFAULT_FROM_EMAIL = os.getenv(
    'DEFAULT_FROM_EMAIL', os.getenv('EMAIL_HOST_USER') or 'lifeos@localhost'
)

# ---------------------------------------------------------------------------
# CORS
# ---------------------------------------------------------------------------
CORS_ALLOWED_ORIGINS = _get_list(
    'CORS_ALLOWED_ORIGINS',
    [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://localhost:5173',
        'http://127.0.0.1:5173',
    ],
)
CORS_ALLOW_CREDENTIALS = True

# ---------------------------------------------------------------------------
# Django REST Framework & JWT
# ---------------------------------------------------------------------------
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_FILTER_BACKENDS': (
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ),
    'DEFAULT_RENDERER_CLASSES': (
        'rest_framework.renderers.JSONRenderer',
    ),
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(
        minutes=int(os.getenv('JWT_ACCESS_MINUTES', '30'))
    ),
    'REFRESH_TOKEN_LIFETIME': timedelta(
        days=int(os.getenv('JWT_REFRESH_DAYS', '7'))
    ),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

# ---------------------------------------------------------------------------
# AI Assistant
# ---------------------------------------------------------------------------
FIELD_ENCRYPTION_KEY = os.getenv('FIELD_ENCRYPTION_KEY') or SECRET_KEY
OPENROUTER_BASE_URL = os.getenv(
    'OPENROUTER_BASE_URL', 'https://openrouter.ai/api/v1'
)
# Applies only to addresses the user configures (HTTP tools, memory servers).
# URLs chosen by a model can never reach private networks.
AI_ALLOW_PRIVATE_HOSTS = _get_bool(
    'AI_ALLOW_PRIVATE_HOSTS'
) if os.getenv('AI_ALLOW_PRIVATE_HOSTS') else DEBUG
# Runs execute in a background thread; tests run them inline instead.
AI_RUN_INLINE = False
# Total tries for a run, counting the first.
AI_MAX_ATTEMPTS = int(os.getenv('AI_MAX_ATTEMPTS', '4'))
# Hand runs started from the web app to a Celery worker instead of a thread.
# Turn on only while a worker is running.
AI_USE_CELERY = _get_bool('AI_USE_CELERY')

# ---------------------------------------------------------------------------
# Celery
# ---------------------------------------------------------------------------
CELERY_BROKER_URL = os.getenv('CELERY_BROKER_URL', 'redis://127.0.0.1:6379/0')
CELERY_TIMEZONE = os.getenv('CELERY_TIMEZONE', 'Africa/Nairobi')
CELERY_BEAT_SCHEDULER = 'django_celery_beat.schedulers:DatabaseScheduler'
CELERY_BEAT_SCHEDULE = {
    'heal-agent-runs': {
        'task': 'applications.ai_agent.tasks.heal_agent_runs',
        'schedule': 300.0,
    },
}
CELERY_BROKER_TRANSPORT_OPTIONS = {'visibility_timeout': 8 * 3600}
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True
