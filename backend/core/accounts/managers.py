"""Custom user manager for email-based authentication."""

from django.contrib.auth.models import BaseUserManager


class UserManager(BaseUserManager):
    """Manager for creating standard and administrative users."""

    def create_user(
        self,
        email: str,
        password: str | None = None,
        name: str = '',
        **extra_fields,
    ):
        """Create and save a regular user with the given email."""
        if not email or not email.strip():
            raise ValueError('An email address is required.')

        normalized_email = self.normalize_email(email).strip().lower()
        clean_name = name.strip() or _derive_name_from_email(normalized_email)

        user = self.model(
            email=normalized_email,
            name=clean_name,
            **extra_fields,
        )
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(
        self,
        email: str,
        password: str | None = None,
        name: str = 'Administrator',
        **extra_fields,
    ):
        """Create and save a superuser with full admin privileges."""
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)

        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')

        return self.create_user(
            email=email,
            password=password,
            name=name,
            **extra_fields,
        )


def _derive_name_from_email(email: str) -> str:
    """Build a readable fallback display name from an email local part."""
    local_part = email.split('@', 1)[0]
    cleaned = local_part.replace('.', ' ').replace('_', ' ').replace('-', ' ')
    return cleaned.title() or 'Student'
