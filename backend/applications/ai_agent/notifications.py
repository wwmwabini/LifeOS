"""Emails to the user about what their agents did."""

import logging

from django.core.mail import send_mail

from .models import AssistantSettings

logger = logging.getLogger(__name__)

EVENTS = ('pack_ready', 'run_failed', 'run_retrying')


def recipient(user) -> str:
    """The only address agent email can go to."""
    config = AssistantSettings.objects.filter(user=user).first()
    return (config and config.notification_email) or user.email


def send(user, subject: str, body: str) -> None:
    """Send an email to the user; raises when delivery fails."""
    subject = ' '.join(subject.split())[:200]
    send_mail(subject, body, None, [recipient(user)])


def notify(user, event: str, subject: str, body: str) -> None:
    """Email the user if they asked to hear about this event. A mail
    problem must never fail the run that triggered it."""
    config = AssistantSettings.objects.filter(user=user).first()
    if not config or event not in config.email_events:
        return
    try:
        send(user, subject, body)
    except Exception:
        logger.exception('Could not send the %s email', event)
