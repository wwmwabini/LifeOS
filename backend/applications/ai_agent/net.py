"""Outbound HTTP helpers with address checks and size limits."""

import ipaddress
import socket
from urllib.parse import urljoin, urlsplit

import requests

USER_AGENT = 'Mozilla/5.0 (compatible; personal-study-assistant/1.0)'
MAX_BYTES = 4 * 1024 * 1024
MAX_REDIRECTS = 5


class FetchError(Exception):
    """A request could not be completed; the message is safe to show."""


def check_url(url: str, allow_private: bool = False) -> None:
    """Reject URLs that are not http(s) or point into a private network."""
    parts = urlsplit(url)
    if parts.scheme not in {'http', 'https'} or not parts.hostname:
        raise FetchError('Only full http(s) addresses are supported.')
    if allow_private:
        return
    try:
        port = parts.port or (443 if parts.scheme == 'https' else 80)
        infos = socket.getaddrinfo(parts.hostname, port)
    except (OSError, UnicodeError, ValueError) as exc:
        raise FetchError(f'Could not find {parts.hostname}.') from exc
    for info in infos:
        if not ipaddress.ip_address(info[4][0]).is_global:
            raise FetchError('That address is on a private network.')


def request(
    method: str,
    url: str,
    *,
    allow_private: bool = False,
    follow_redirects: bool = False,
    timeout: float = 30,
    headers: dict | None = None,
    **kwargs,
) -> tuple[requests.Response, str]:
    """Send a request and return the response with its decoded text."""
    headers = {'User-Agent': USER_AGENT, **(headers or {})}
    for _ in range(MAX_REDIRECTS + 1):
        check_url(url, allow_private)
        try:
            response = requests.request(
                method,
                url,
                headers=headers,
                timeout=timeout,
                allow_redirects=False,
                stream=True,
                **kwargs,
            )
            with response:
                if follow_redirects and response.is_redirect:
                    url = urljoin(url, response.headers['Location'])
                    continue
                chunks, size = [], 0
                for chunk in response.iter_content(65536):
                    size += len(chunk)
                    if size > MAX_BYTES:
                        raise FetchError('The response is too large.')
                    chunks.append(chunk)
        except requests.RequestException as exc:
            host = urlsplit(url).hostname
            raise FetchError(
                f'Could not reach {host} ({type(exc).__name__}).'
            ) from exc
        content_type = response.headers.get('Content-Type', '')
        encoding = (
            response.encoding if 'charset' in content_type.lower() else None
        )
        try:
            text = b''.join(chunks).decode(encoding or 'utf-8', 'replace')
        except LookupError:
            text = b''.join(chunks).decode('utf-8', 'replace')
        return response, text
    raise FetchError('Too many redirects.')
