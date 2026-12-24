"""Tool registry and the context handed to every tool call."""

import importlib
import inspect
import pkgutil
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from django.utils.text import slugify


class ToolError(Exception):
    """A tool failed in a way the model can read and react to."""


@dataclass
class ToolContext:
    """Who is calling a tool, plus what this run has discovered so far."""

    user: Any
    run: Any = None
    memory: Any = None
    # Pages actually opened or listed by tools: url -> title. Study packs may
    # only cite these, so a model cannot invent a source.
    sources: dict[str, str] = field(default_factory=dict)
    # Questions found printed in articles: normalised text -> (url, title).
    printed_questions: dict[str, tuple[str, str]] = field(
        default_factory=dict
    )


@dataclass(frozen=True)
class BuiltinTool:
    """A Python function exposed to agents."""

    key: str
    category: str
    name: str
    description: str
    parameters: dict
    func: Callable

    @property
    def category_key(self) -> str:
        """Return the stable category identity."""
        return slugify(self.category)


REGISTRY: dict[str, BuiltinTool] = {}


def param(
    kind: str, description: str = '', *, required: bool = True, **schema
) -> dict:
    """Describe one tool parameter as JSON Schema."""
    result = {'type': kind, **schema, '_required': required}
    if description:
        result['description'] = description
    return result


def object_schema(params: dict[str, dict]) -> dict:
    """Combine ``param()`` entries into an object schema."""
    return {
        'type': 'object',
        'properties': {
            name: {k: v for k, v in spec.items() if k != '_required'}
            for name, spec in params.items()
        },
        'required': [
            name for name, spec in params.items() if spec.get('_required')
        ],
    }


def tool(category: str, name: str, params: dict | None = None) -> Callable:
    """Register a function as a built-in tool."""

    def register(func: Callable) -> Callable:
        key = func.__name__
        if key in REGISTRY:
            raise RuntimeError(f'Duplicate tool name: {key}')
        REGISTRY[key] = BuiltinTool(
            key=key,
            category=category,
            name=name,
            description=inspect.cleandoc(func.__doc__ or name),
            parameters=object_schema(params or {}),
            func=func,
        )
        return func

    return register


def autodiscover() -> None:
    """Import every module in this package so its tools register."""
    package = importlib.import_module(__package__)
    for module in pkgutil.iter_modules(package.__path__):
        importlib.import_module(f'{__package__}.{module.name}')
