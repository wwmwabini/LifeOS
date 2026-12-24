"""Memory providers. Add a provider by subclassing ``MemoryProvider``."""

import json
import re
from urllib.parse import quote

from django.conf import settings

from . import net
from .models import LocalMemory, MemoryStore


class MemoryStoreError(Exception):
    """A memory store could not be used."""


class MemoryProvider:
    """Interface shared by all memory backends."""

    # Whether the provider can distil facts from a raw conversation.
    extracts_facts = False

    def __init__(self, store: MemoryStore, scope: str = '') -> None:
        self.store = store
        self.namespace = (
            f'{store.namespace}:{scope}' if scope else store.namespace
        )

    def add(self, content: str) -> None:
        """Remember one fact."""
        raise NotImplementedError

    def search(self, query: str) -> list[str]:
        """Return the facts most relevant to a query."""
        raise NotImplementedError

    def recent(self) -> list[dict]:
        """Return recent facts as ``{'id', 'content'}``."""
        raise NotImplementedError

    def delete(self, memory_id: str) -> None:
        """Forget one fact."""
        raise NotImplementedError

    def capture(self, messages: list[dict]) -> None:
        """Extract facts from a conversation, when supported."""


def _words(text: str) -> set[str]:
    return {word for word in re.findall(r'\w+', text.lower()) if len(word) > 2}


class LocalProvider(MemoryProvider):
    """Keyword memory in the app's own database; needs no account."""

    def _items(self):
        return LocalMemory.objects.filter(
            store=self.store, namespace=self.namespace
        )

    def add(self, content: str) -> None:
        if not self._items().filter(content=content).exists():
            LocalMemory.objects.create(
                store=self.store, namespace=self.namespace, content=content
            )

    def search(self, query: str) -> list[str]:
        wanted = _words(query)
        scored = [
            (len(wanted & _words(content)), content)
            for content in self._items().values_list('content', flat=True)[
                :2000
            ]
        ]
        # Stable sort keeps the newest first among equal matches.
        scored.sort(key=lambda pair: pair[0], reverse=True)
        return [
            content for score, content in scored[: self.store.top_k] if score
        ]

    def recent(self) -> list[dict]:
        # The management view shows private agent scopes as well.
        items = LocalMemory.objects.filter(store=self.store)[:200]
        return [{'id': str(i.id), 'content': i.content} for i in items]

    def delete(self, memory_id: str) -> None:
        LocalMemory.objects.filter(store=self.store, id=memory_id).delete()


class Mem0Provider(MemoryProvider):
    """Hosted mem0 Platform (v3 REST API)."""

    extracts_facts = True
    default_url = 'https://api.mem0.ai'

    def _call(self, method: str, path: str, body: dict | None = None):
        if not self.store.api_key:
            raise MemoryStoreError(f'{self.store.name} has no mem0 API key.')
        url = (self.store.base_url or self.default_url).rstrip('/') + path
        try:
            response, text = net.request(
                method,
                url,
                json=body,
                headers={'Authorization': f'Token {self.store.api_key}'},
                allow_private=settings.AI_ALLOW_PRIVATE_HOSTS,
            )
        except net.FetchError as exc:
            raise MemoryStoreError(str(exc)) from exc
        if response.status_code in {401, 403}:
            raise MemoryStoreError('mem0 rejected the API key.')
        if response.status_code >= 300:
            raise MemoryStoreError(
                f'mem0 error {response.status_code}: {text[:200]}'
            )
        try:
            return json.loads(text) if text else {}
        except ValueError as exc:
            raise MemoryStoreError('mem0 sent an unexpected response.') from exc

    def _results(self, path: str, body: dict) -> list[dict]:
        data = self._call('POST', path, body)
        return data.get('results', []) if isinstance(data, dict) else []

    def add(self, content: str) -> None:
        self._call(
            'POST',
            '/v3/memories/add/',
            {
                'user_id': self.namespace,
                'messages': [{'role': 'user', 'content': content}],
                'infer': False,
            },
        )

    def capture(self, messages: list[dict]) -> None:
        self._call(
            'POST',
            '/v3/memories/add/',
            {'user_id': self.namespace, 'messages': messages},
        )

    def search(self, query: str) -> list[str]:
        results = self._results(
            '/v3/memories/search/',
            {
                'query': query[:2000],
                'filters': {'user_id': self.namespace},
                'top_k': self.store.top_k,
                'threshold': self.store.threshold,
                'rerank': self.store.rerank,
            },
        )
        return [item['memory'] for item in results if item.get('memory')]

    def recent(self) -> list[dict]:
        results = self._results(
            '/v3/memories/?page=1&page_size=100',
            {'filters': {'user_id': self.namespace}},
        )
        return [
            {'id': item['id'], 'content': item.get('memory', '')}
            for item in results
        ]

    def delete(self, memory_id: str) -> None:
        self._call('DELETE', f'/v1/memories/{quote(memory_id, safe="")}/')


PROVIDERS: dict[str, type[MemoryProvider]] = {
    MemoryStore.Provider.LOCAL: LocalProvider,
    MemoryStore.Provider.MEM0: Mem0Provider,
}


def get_provider(store: MemoryStore, scope: str = '') -> MemoryProvider:
    """Return the backend for a memory store."""
    return PROVIDERS[store.provider](store, scope)
