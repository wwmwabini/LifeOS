"""App configuration for core.accounts."""

from django.apps import AppConfig


class AccountsConfig(AppConfig):
    """Configuration for the authentication and accounts app."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'core.accounts'
