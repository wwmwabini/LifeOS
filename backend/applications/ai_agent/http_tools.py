"""Run and validate tools that call a web API without any Python code."""

import json
import re
from urllib.parse import quote, urlsplit

from django.conf import settings

from . import net
from .models import Tool
from .tools.base import ToolError

METHODS = ('GET', 'POST', 'PUT', 'PATCH', 'DELETE')
PLACEHOLDER = re.compile(r'\{\{\s*(\w+)\s*\}\}')
MAX_CHARS = 12000


def validate_config(config: dict) -> dict:
    """Check an HTTP tool definition and drop unknown fields."""
    method = str(config.get('method', 'GET')).upper()
    if method not in METHODS:
        raise ValueError(f'Method must be one of {", ".join(METHODS)}.')
    url = str(config.get('url', '')).strip()
    parts = urlsplit(url)
    if parts.scheme not in {'http', 'https'} or not parts.hostname:
        raise ValueError('Enter a full http(s) URL.')
    # The model fills placeholders; it must not choose where secrets go.
    if PLACEHOLDER.search(parts.netloc):
        raise ValueError('The host name cannot contain a {{placeholder}}.')
    headers = config.get('headers') or {}
    if not isinstance(headers, dict) or not all(
        isinstance(v, str) for v in headers.values()
    ):
        raise ValueError('Headers must be an object of text values.')
    timeout = config.get('timeout', 30)
    if (
        isinstance(timeout, bool)
        or not isinstance(timeout, int | float)
        or not 1 <= timeout <= 120
    ):
        raise ValueError('Timeout must be between 1 and 120 seconds.')
    return {
        'method': method, 'url': url, 'headers': headers, 'timeout': timeout,
    }


def execute(tool: Tool, arguments: dict) -> str:
    """Call the API. Arguments not used in the URL are sent as query
    parameters for GET and DELETE, and as a JSON body otherwise."""
    config = tool.config
    used = set(PLACEHOLDER.findall(config['url']))
    missing = used - arguments.keys()
    if missing:
        raise ToolError(f'Missing: {", ".join(sorted(missing))}.')
    url = PLACEHOLDER.sub(
        lambda match: quote(str(arguments[match[1]]), safe=''), config['url']
    )
    rest = {k: v for k, v in arguments.items() if k not in used}
    payload: dict = {}
    if rest and config['method'] in {'GET', 'DELETE'}:
        payload['params'] = rest
    elif rest:
        payload['json'] = rest
    headers = dict(config.get('headers') or {})
    if tool.secret_headers:
        headers.update(json.loads(tool.secret_headers))
    try:
        # Redirects are not followed: they could carry secrets elsewhere.
        response, text = net.request(
            config['method'],
            url,
            headers=headers,
            timeout=config.get('timeout', 30),
            allow_private=settings.AI_ALLOW_PRIVATE_HOSTS,
            **payload,
        )
    except net.FetchError as exc:
        raise ToolError(str(exc)) from exc
    if response.status_code >= 300:
        raise ToolError(f'HTTP {response.status_code}: {text[:1000]}')
    if len(text) > MAX_CHARS:
        text = text[:MAX_CHARS] + '\n[truncated]'
    return text
