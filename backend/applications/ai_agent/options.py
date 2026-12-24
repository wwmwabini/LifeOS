"""Catalogue of configurable OpenRouter request options.

The settings and agent forms are rendered from this list, so exposing a new
OpenRouter parameter only takes one more entry here.
"""

from dataclasses import asdict, dataclass
from typing import Any


@dataclass(frozen=True)
class Option:
    """One setting: how to show it, validate it and send it."""

    key: str
    group: str
    label: str
    type: str  # number | integer | boolean | enum | text | list | json
    path: str = ''  # dotted location in the request body; '' = special-cased
    help: str = ''
    min: float | None = None
    max: float | None = None
    step: float | None = None
    choices: tuple[str, ...] = ()
    max_items: int | None = None
    # Name in a model's `supported_parameters`, used for UI hints.
    param: str = ''


SAMPLING = 'Sampling'
OUTPUT = 'Output'
REASONING = 'Reasoning'
TOOLS = 'Tool use'
ROUTING = 'Models & provider routing'
COST = 'Cost & performance'
PRIVACY = 'Privacy'
ADVANCED = 'Advanced'

OPTIONS: tuple[Option, ...] = (
    Option('temperature', SAMPLING, 'Temperature', 'number', 'temperature',
           'Lower is more precise, higher is more varied.',
           0, 2, 0.1, param='temperature'),
    Option('top_p', SAMPLING, 'Top P', 'number', 'top_p',
           'Only consider tokens within this cumulative probability.',
           0, 1, 0.05, param='top_p'),
    Option('top_k', SAMPLING, 'Top K', 'integer', 'top_k',
           'Only consider the K most likely tokens. 0 turns it off.',
           0, param='top_k'),
    Option('min_p', SAMPLING, 'Min P', 'number', 'min_p',
           'Drop tokens far less likely than the best one.',
           0, 1, 0.05, param='min_p'),
    Option('top_a', SAMPLING, 'Top A', 'number', 'top_a',
           'Dynamic cut-off based on the most likely token.',
           0, 1, 0.05, param='top_a'),
    Option('frequency_penalty', SAMPLING, 'Frequency penalty', 'number',
           'frequency_penalty', 'Discourage frequently repeated tokens.',
           -2, 2, 0.1, param='frequency_penalty'),
    Option('presence_penalty', SAMPLING, 'Presence penalty', 'number',
           'presence_penalty', 'Discourage tokens already used.',
           -2, 2, 0.1, param='presence_penalty'),
    Option('repetition_penalty', SAMPLING, 'Repetition penalty', 'number',
           'repetition_penalty', '1.0 means no penalty.',
           0, 2, 0.05, param='repetition_penalty'),
    Option('seed', SAMPLING, 'Seed', 'integer', 'seed',
           'Repeatable sampling where the model supports it.',
           param='seed'),
    Option('logit_bias', SAMPLING, 'Logit bias', 'json', 'logit_bias',
           'JSON object of token id to bias, -100 to 100.',
           param='logit_bias'),

    Option('max_tokens', OUTPUT, 'Max output tokens', 'integer',
           'max_tokens', 'Limit for each model response, not the whole run.',
           16, param='max_tokens'),
    Option('verbosity', OUTPUT, 'Verbosity', 'enum', 'verbosity',
           'How detailed answers should be.',
           choices=('low', 'medium', 'high', 'xhigh', 'max'),
           param='verbosity'),
    Option('stop', OUTPUT, 'Stop sequences', 'list', 'stop',
           'Up to 4. Generation ends when one appears.',
           max_items=4, param='stop'),
    Option('response_format', OUTPUT, 'Response format', 'json',
           'response_format',
           'JSON object, e.g. {"type": "json_object"}.',
           param='response_format'),

    Option('reasoning_effort', REASONING, 'Reasoning effort', 'enum',
           'reasoning.effort',
           'How hard the model thinks. More effort costs more.',
           choices=('none', 'minimal', 'low', 'medium', 'high', 'xhigh',
                    'max'),
           param='reasoning'),
    Option('reasoning_max_tokens', REASONING, 'Reasoning token budget',
           'integer', 'reasoning.max_tokens',
           'Use instead of effort; the two cannot be combined.',
           1, param='reasoning'),
    Option('reasoning_exclude', REASONING, 'Hide reasoning from responses',
           'boolean', 'reasoning.exclude', param='reasoning'),

    Option('tool_choice', TOOLS, 'Tool choice', 'enum', 'tool_choice',
           '"required" forces a tool call on the first step only.',
           choices=('auto', 'required', 'none'), param='tool_choice'),
    Option('parallel_tool_calls', TOOLS, 'Parallel tool calls', 'boolean',
           'parallel_tool_calls',
           'Let the model ask for several tools at once.',
           param='parallel_tool_calls'),

    Option('fallback_models', ROUTING, 'Fallback models', 'list', 'models',
           'Tried in order when the main model is unavailable.'),
    Option('provider_order', ROUTING, 'Preferred providers', 'list',
           'provider.order', 'Provider slugs, first choice first.'),
    Option('provider_only', ROUTING, 'Only these providers', 'list',
           'provider.only'),
    Option('provider_ignore', ROUTING, 'Never these providers', 'list',
           'provider.ignore'),
    Option('allow_fallbacks', ROUTING, 'Allow other providers as backup',
           'boolean', 'provider.allow_fallbacks'),
    Option('require_parameters', ROUTING,
           'Only providers supporting every setting', 'boolean',
           'provider.require_parameters',
           'Otherwise unsupported settings are silently ignored.'),
    Option('provider_sort', ROUTING, 'Choose providers by', 'enum',
           'provider.sort',
           choices=('price', 'throughput', 'latency', 'exacto')),
    Option('quantizations', ROUTING, 'Allowed quantizations', 'list',
           'provider.quantizations', 'e.g. fp16, bf16, fp8, int8.'),

    Option('prompt_cache', COST, 'Prompt caching', 'enum', '',
           'Reuses earlier context on each step; much cheaper for agents '
           'that call many tools.',
           choices=('off', '5m', '1h')),
    Option('max_price_prompt', COST, 'Max input price', 'number',
           'provider.max_price.prompt', 'USD per million input tokens.',
           0, step=0.1),
    Option('max_price_completion', COST, 'Max output price', 'number',
           'provider.max_price.completion',
           'USD per million output tokens.', 0, step=0.1),
    Option('service_tier', COST, 'Service tier', 'enum', 'service_tier',
           'Flex is cheaper and slower; priority is faster and dearer.',
           choices=('auto', 'default', 'flex', 'priority', 'scale',
                    'ultrafast')),
    Option('preferred_max_latency', COST, 'Preferred max latency', 'number',
           'provider.preferred_max_latency', 'Seconds.', 0, step=0.5),
    Option('preferred_min_throughput', COST, 'Preferred min throughput',
           'number', 'provider.preferred_min_throughput',
           'Tokens per second.', 0, step=5),
    Option('context_compression', COST, 'Compress over-long context',
           'boolean', '',
           'Trims the middle of the conversation if it outgrows the model.'),
    Option('request_timeout', COST, 'Request timeout', 'integer', '',
           'Seconds to wait for each model response.', 10, 600),

    Option('data_collection', PRIVACY, 'Providers that keep data', 'enum',
           'provider.data_collection',
           '"deny" skips providers that may store or train on prompts.',
           choices=('allow', 'deny')),
    Option('zdr', PRIVACY, 'Zero data retention only', 'boolean',
           'provider.zdr'),

    Option('app_title', ADVANCED, 'App title', 'text', '',
           'Optional name sent to OpenRouter for its activity log.'),
    Option('app_url', ADVANCED, 'App URL', 'text', '',
           'Optional. Sent as HTTP-Referer, with the app marked hidden.'),
    Option('extra_body', ADVANCED, 'Extra request fields', 'json', '',
           'JSON object merged into every request, for anything OpenRouter '
           'adds that is not listed here.'),
)

OPTIONS_BY_KEY = {option.key: option for option in OPTIONS}
# The agent loop owns these, so extra_body must not replace them.
RESERVED_BODY_KEYS = {
    'messages', 'tools', 'stream', 'model', 'session_id', 'prompt', 'input',
}
EXCLUSIVE = ('reasoning_effort', 'reasoning_max_tokens')


def catalogue() -> list[dict]:
    """Describe every option for the frontend form."""
    return [asdict(option) for option in OPTIONS]


def _clean_value(option: Option, value: Any) -> Any:
    kind = option.type
    if kind == 'boolean':
        if not isinstance(value, bool):
            raise ValueError('must be true or false')
    elif kind in {'number', 'integer'}:
        if isinstance(value, bool) or not isinstance(value, int | float):
            raise ValueError('must be a number')
        if value != value or value in (float('inf'), float('-inf')):
            raise ValueError('must be a finite number')
        if kind == 'integer':
            if int(value) != value:
                raise ValueError('must be a whole number')
            value = int(value)
        if option.min is not None and value < option.min:
            raise ValueError(f'must be at least {option.min}')
        if option.max is not None and value > option.max:
            raise ValueError(f'must be at most {option.max}')
    elif kind == 'enum':
        if value not in option.choices:
            raise ValueError(f'must be one of {", ".join(option.choices)}')
    elif kind == 'text':
        if not isinstance(value, str) or not value.isprintable():
            raise ValueError('must be a single line of text')
        value = value.strip()
        # Sent as an HTTP header, which only carries latin-1.
        if not value.isascii():
            raise ValueError('must use plain ASCII characters')
    elif kind == 'list':
        if not isinstance(value, list) or not all(
            isinstance(item, str) for item in value
        ):
            raise ValueError('must be a list of text values')
        value = [item.strip() for item in value if item.strip()]
        if option.max_items and len(value) > option.max_items:
            raise ValueError(f'allows at most {option.max_items} entries')
    elif kind == 'json':
        if not isinstance(value, dict):
            raise ValueError('must be a JSON object')
    return value


def clean_options(raw: Any) -> dict:
    """Validate a mapping of option values, dropping unset ones."""
    if not isinstance(raw, dict):
        raise ValueError('Options must be an object.')
    cleaned = {}
    for key, value in raw.items():
        option = OPTIONS_BY_KEY.get(key)
        if option is None:
            raise ValueError(f'Unknown option: {key}.')
        if value is None or value == '' or value == [] or value == {}:
            continue
        try:
            cleaned[key] = _clean_value(option, value)
        except ValueError as exc:
            raise ValueError(f'{option.label} {exc}.') from exc
    if all(key in cleaned for key in EXCLUSIVE):
        raise ValueError(
            'Set either reasoning effort or a reasoning token budget, '
            'not both.'
        )
    reserved = RESERVED_BODY_KEYS & cleaned.get('extra_body', {}).keys()
    if reserved:
        raise ValueError(
            'Extra request fields cannot set: '
            f'{", ".join(sorted(reserved))}.'
        )
    return cleaned


def merge_options(defaults: dict, overrides: dict) -> dict:
    """Apply an agent's options on top of the user's defaults."""
    merged = dict(defaults)
    if any(key in overrides for key in EXCLUSIVE):
        for key in EXCLUSIVE:
            merged.pop(key, None)
    return {**merged, **overrides}


def build_request(options: dict) -> tuple[dict, dict]:
    """Turn option values into OpenRouter body fields and headers."""
    body: dict = {}
    for key, value in options.items():
        option = OPTIONS_BY_KEY.get(key)
        if option is None or not option.path:
            continue
        # The API defines price ceilings as strings.
        if key.startswith('max_price_'):
            value = str(value)
        target = body
        *parents, leaf = option.path.split('.')
        for parent in parents:
            target = target.setdefault(parent, {})
        target[leaf] = value

    cache = options.get('prompt_cache', 'off')
    if cache != 'off':
        body['cache_control'] = {'type': 'ephemeral', 'ttl': cache}
    if 'context_compression' in options:
        body['plugins'] = [
            {
                'id': 'context-compression',
                'enabled': options['context_compression'],
            }
        ]
    body.update(options.get('extra_body', {}))

    headers = {}
    if options.get('app_title'):
        headers['X-OpenRouter-Title'] = options['app_title']
    if options.get('app_url'):
        headers['HTTP-Referer'] = options['app_url']
        headers['X-OpenRouter-App-Visibility'] = 'hidden'
    return body, headers
