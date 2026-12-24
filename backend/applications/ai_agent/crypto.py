"""Encryption at rest for API keys and other user secrets."""

import base64
import hashlib

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.db import models


def _fernet() -> Fernet:
    digest = hashlib.sha256(settings.FIELD_ENCRYPTION_KEY.encode()).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt(value: str) -> str:
    """Encrypt text; an empty value stays empty."""
    return _fernet().encrypt(value.encode()).decode() if value else ''


def decrypt(value: str) -> str:
    """Decrypt text, returning '' when the encryption key has changed."""
    if not value:
        return ''
    try:
        return _fernet().decrypt(value.encode()).decode()
    except InvalidToken:
        return ''


def mask(value: str) -> str:
    """Return a short hint that identifies a secret without exposing it."""
    if not value:
        return ''
    return f'…{value[-4:]}' if len(value) >= 12 else '…'


class EncryptedTextField(models.TextField):
    """Text field that is plain in Python and encrypted in the database."""

    def from_db_value(self, value, _expression, _connection):
        return decrypt(value) if value else ''

    def get_prep_value(self, value):
        return encrypt(super().get_prep_value(value) or '')
