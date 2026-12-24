"""Built-in agent tools.

To add a tool, write a function in any module of this package:

    from .base import ToolContext, param, tool

    @tool('Finance', 'Exchange rate', {
        'currency': param('string', 'ISO code, e.g. KES'),
    })
    def exchange_rate(ctx: ToolContext, currency: str) -> dict:
        '''Look up the current exchange rate for a currency.'''
        ...

The function name is what the model calls and the docstring tells it when to
use it. New modules are discovered on startup and the category is created if
it does not exist, so the tool simply appears in the interface.
"""
