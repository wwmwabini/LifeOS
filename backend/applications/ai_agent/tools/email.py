"""Email tools."""

from .. import notifications
from .base import ToolContext, ToolError, param, tool


@tool('General', 'Email me', {
    'subject': param('string', 'Short subject line'),
    'message': param('string', 'Plain-text body'),
})
def send_email(ctx: ToolContext, subject: str, message: str) -> str:
    """Send an email to the user. It can only go to their own address. Use
    it when they ask to be emailed, or for something they should not miss."""
    # A fixed recipient means text on a web page cannot redirect mail.
    if ctx.run and ctx.run.steps.filter(tool_key='send_email').count() >= 3:
        raise ToolError('The email limit for this run has been reached.')
    try:
        notifications.send(ctx.user, subject, message[:20000])
    except Exception as exc:
        raise ToolError(f'The email could not be sent: {exc}') from exc
    return 'Email sent.'
