"""Tools that read and write the agent's memory."""

from ..memory import MemoryStoreError
from .base import ToolContext, ToolError, param, tool


def _provider(ctx: ToolContext):
    if ctx.memory is None:
        raise ToolError('This agent has no memory configured.')
    return ctx.memory


@tool('Memory', 'Save to memory', {
    'fact': param('string', 'One self-contained fact worth keeping'),
})
def remember(ctx: ToolContext, fact: str) -> str:
    """Save a lasting fact about the user, such as a preference, a goal or
    what they have already studied. Do not save temporary details."""
    try:
        _provider(ctx).add(fact.strip())
    except MemoryStoreError as exc:
        raise ToolError(str(exc)) from exc
    return 'Saved.'


@tool('Memory', 'Search memory', {
    'query': param('string', 'What to look for'),
})
def recall(ctx: ToolContext, query: str) -> list[str]:
    """Search what has been remembered about the user in earlier sessions."""
    try:
        return _provider(ctx).search(query)
    except MemoryStoreError as exc:
        raise ToolError(str(exc)) from exc
