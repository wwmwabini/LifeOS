"""General-purpose tools."""

from bs4 import BeautifulSoup
from django.utils import timezone

from .. import net
from .base import ToolContext, ToolError, param, tool

MAX_CHARS = 12000


@tool('General', 'Current date and time')
def current_datetime(_ctx: ToolContext) -> dict:
    """Get the current date, weekday and time."""
    now = timezone.localtime()
    return {'datetime': now.isoformat(), 'weekday': now.strftime('%A')}


@tool('General', 'Read a web page', {
    'url': param('string', 'Full http(s) address of the page'),
})
def fetch_web_page(ctx: ToolContext, url: str) -> dict:
    """Download a public web page and return its readable text."""
    try:
        response, text = net.request('GET', url, follow_redirects=True)
    except net.FetchError as exc:
        raise ToolError(str(exc)) from exc
    if response.status_code != 200:
        raise ToolError(
            f'The site did not provide the page (HTTP '
            f'{response.status_code}). It may block automated access.'
        )
    kind = response.headers.get('Content-Type', '').lower()
    if 'html' not in kind and not kind.startswith('text/'):
        raise ToolError(f'Not a readable page (type: {kind or "unknown"}).')
    title = url
    if 'html' in kind:
        soup = BeautifulSoup(text, 'html.parser')
        if soup.title:
            title = soup.title.get_text(' ', strip=True) or url
        for tag in soup(['script', 'style', 'nav', 'footer', 'noscript']):
            tag.decompose()
        body = soup.find('article') or soup.find('main') or soup
        text = body.get_text('\n', strip=True)
    ctx.sources[url] = title
    return {
        'title': title,
        'url': url,
        'text': text[:MAX_CHARS],
        'truncated': len(text) > MAX_CHARS,
    }
