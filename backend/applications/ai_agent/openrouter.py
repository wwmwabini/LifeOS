"""Minimal OpenRouter API client."""

import time

import requests
from django.conf import settings
from django.core.cache import cache

MODELS_CACHE_KEY = 'openrouter:models'
RETRY_STATUSES = {408, 429, 500, 502, 503, 504, 524, 529}


class OpenRouterError(Exception):
    """An OpenRouter failure with a message suitable for the user."""

    def __init__(
        self,
        message: str,
        retryable: bool = False,
        status: int | None = None,
    ) -> None:
        super().__init__(message)
        self.retryable = retryable
        self.status = status


def _url(path: str) -> str:
    return settings.OPENROUTER_BASE_URL.rstrip('/') + path


def _describe(error: dict, status: int) -> str:
    message = str(error.get('message') or 'Unknown error')
    metadata = error.get('metadata')
    raw = metadata.get('raw') if isinstance(metadata, dict) else None
    detail = f' - {str(raw)[:300]}' if raw else ''
    return f'OpenRouter error {status}: {message}{detail}'


def _parse(response: requests.Response) -> dict:
    try:
        data = response.json()
    except ValueError:
        data = None
    status = response.status_code
    error = data.get('error') if isinstance(data, dict) else None
    if status >= 400 or error or not isinstance(data, dict):
        if not isinstance(error, dict):
            error = {'message': error or 'Unexpected response'}
        code = error.get('code', status)
        code = code if isinstance(code, int) else status
        raise OpenRouterError(
            _describe(error, code), code in RETRY_STATUSES, code
        )
    return data


def chat(
    api_key: str,
    body: dict,
    headers: dict,
    timeout: int = 300,
    attempts: int = 3,
) -> dict:
    """Create a chat completion, retrying temporary failures."""
    for attempt in range(1, attempts + 1):
        try:
            data = _parse(
                requests.post(
                    _url('/chat/completions'),
                    json=body,
                    headers={**headers, 'Authorization': f'Bearer {api_key}'},
                    timeout=(15, timeout),
                )
            )
            choices = data.get('choices') or []
            if not choices:
                raise OpenRouterError('The model returned no answer.', True)
            error = choices[0].get('error')
            if error:
                code = error.get('code')
                raise OpenRouterError(
                    _describe(error, code), code in RETRY_STATUSES, code
                )
            return data
        except requests.Timeout as exc:
            # Not retried: the slow request may already have been billed.
            raise OpenRouterError(
                f'The model did not respond within {timeout} seconds.'
            ) from exc
        except requests.RequestException as exc:
            failure = OpenRouterError(
                f'Could not reach OpenRouter ({type(exc).__name__}).', True
            )
        except OpenRouterError as exc:
            failure = exc
        if not failure.retryable or attempt == attempts:
            raise failure
        time.sleep(2**attempt)
    raise AssertionError('unreachable')


def list_models() -> list[dict]:
    """Return available text models, cached for an hour."""
    models = cache.get(MODELS_CACHE_KEY)
    if models is not None:
        return models
    try:
        data = _parse(requests.get(_url('/models'), timeout=20))
    except requests.RequestException as exc:
        raise OpenRouterError('Could not reach OpenRouter.') from exc

    def per_million(value) -> float | None:
        # Routers report -1 because the price depends on the chosen model.
        price = float(value or 0)
        return None if price < 0 else round(price * 1_000_000, 4)

    models = [
        {
            'id': item['id'],
            'name': item.get('name') or item['id'],
            'context_length': item.get('context_length'),
            'input_price': per_million(item['pricing'].get('prompt')),
            'output_price': per_million(item['pricing'].get('completion')),
            'supported_parameters': item.get('supported_parameters') or [],
            'reasoning_efforts': (item.get('reasoning') or {}).get(
                'supported_efforts'
            )
            or [],
        }
        for item in data.get('data', [])
        # Batch variants only work through the asynchronous batch endpoint.
        if not item['id'].endswith(':batch')
    ]
    cache.set(MODELS_CACHE_KEY, models, 3600)
    return models


def key_info(api_key: str) -> dict:
    """Check a key and return its spending limits."""
    try:
        response = requests.get(
            _url('/key'),
            headers={'Authorization': f'Bearer {api_key}'},
            timeout=20,
        )
    except requests.RequestException as exc:
        raise OpenRouterError('Could not reach OpenRouter.') from exc
    data = _parse(response).get('data', {})
    return {
        field: data.get(field)
        for field in ('label', 'usage', 'limit', 'limit_remaining')
    }
