"""Tests for agent, tool, memory and settings endpoints."""

import json
from unittest.mock import patch

from django.db import connection
from django.test import SimpleTestCase, override_settings
from django.urls import reverse
from rest_framework.test import APITestCase

from applications.ai_agent import http_tools, net
from applications.ai_agent.models import (
    Agent,
    AssistantSettings,
    MemoryStore,
    Tool,
    ToolCategory,
)
from applications.ai_agent.options import (
    build_request,
    clean_options,
    merge_options,
)
from applications.ai_agent.tools.base import REGISTRY, ToolError
from core.accounts.models import User

KEY = 'sk-or-v1-secret-value-1234'


def url(name: str, *args) -> str:
    return reverse(f'ai_agent:{name}', args=args)


class OptionTests(SimpleTestCase):
    """OpenRouter option validation and mapping."""

    def test_options_map_to_nested_request_fields(self) -> None:
        body, headers = build_request(
            clean_options(
                {
                    'temperature': 0.2,
                    'reasoning_effort': 'high',
                    'provider_order': ['anthropic', ' '],
                    'max_price_prompt': 2.5,
                    'prompt_cache': '5m',
                    'context_compression': True,
                    'app_url': 'https://example.com',
                    'extra_body': {'top_logprobs': 2},
                    'top_p': None,
                }
            )
        )
        self.assertEqual(
            body,
            {
                'temperature': 0.2,
                'reasoning': {'effort': 'high'},
                'provider': {
                    'order': ['anthropic'], 'max_price': {'prompt': '2.5'},
                },
                'cache_control': {'type': 'ephemeral', 'ttl': '5m'},
                'plugins': [{'id': 'context-compression', 'enabled': True}],
                'top_logprobs': 2,
            },
        )
        self.assertEqual(headers['X-OpenRouter-App-Visibility'], 'hidden')

    def test_invalid_options_are_rejected(self) -> None:
        for bad in (
            {'temperature': 3},
            {'temperature': True},
            {'top_k': 1.5},
            {'nope': 1},
            {'reasoning_effort': 'extreme'},
            {'reasoning_effort': 'low', 'reasoning_max_tokens': 100},
            {'extra_body': {'messages': []}},
            {'app_title': 'a\nb'},
        ):
            with self.subTest(bad), self.assertRaises(ValueError):
                clean_options(bad)

    def test_agent_reasoning_replaces_conflicting_default(self) -> None:
        merged = merge_options(
            {'reasoning_effort': 'high', 'seed': 1},
            {'reasoning_max_tokens': 500},
        )
        self.assertEqual(merged, {'reasoning_max_tokens': 500, 'seed': 1})


class NetTests(SimpleTestCase):
    """Address checks for outbound requests."""

    def test_private_addresses_are_blocked(self) -> None:
        for address in (
            'http://127.0.0.1/', 'http://localhost:8000/',
            'http://169.254.169.254/latest', 'http://[::1]/',
            'http://10.0.0.5/', 'file:///etc/passwd',
        ):
            with self.subTest(address), self.assertRaises(net.FetchError):
                net.check_url(address)


class AssistantAPITests(APITestCase):
    """Configuration endpoints."""

    @classmethod
    def setUpTestData(cls) -> None:
        cls.user = User.objects.create_user(
            email='alice@example.com', password='Strong!123', name='Alice'
        )
        cls.other = User.objects.create_user(
            email='bob@example.com', password='Strong!123', name='Bob'
        )

    def setUp(self) -> None:
        self.client.force_authenticate(self.user)
        self.settings = self.client.get(url('settings')).data

    def category(self, name='Finance') -> dict:
        return self.client.post(
            url('tool-category-list'), {'name': name}, format='json'
        ).data

    def http_tool(self, **extra) -> dict:
        return {
            'category': self.category()['id'],
            'kind': 'http',
            'key': 'get_rate',
            'name': 'Rate',
            'description': 'Exchange rate',
            'parameters': {
                'type': 'object',
                'properties': {'code': {'type': 'string'}},
                'required': ['code'],
            },
            'config': {'url': 'https://api.example.com/{{code}}'},
            **extra,
        }

    def test_first_visit_creates_research_agent_once(self) -> None:
        agent = Agent.objects.get(user=self.user)
        self.assertIn(
            'save_study_pack', agent.tools.values_list('key', flat=True)
        )
        agent.delete()
        self.client.get(url('agent-list'))
        self.assertFalse(Agent.objects.filter(user=self.user).exists())

    def test_every_registered_tool_is_listed_in_a_category(self) -> None:
        tools = self.client.get(url('tool-list')).data
        builtin = {t['key'] for t in tools if t['kind'] == 'builtin'}
        self.assertEqual(builtin, set(REGISTRY))
        self.assertTrue(all(t['category'] for t in tools))

    def test_keys_are_encrypted_and_never_returned(self) -> None:
        res = self.client.patch(
            url('settings'), {'openrouter_api_key': KEY}, format='json'
        )
        self.assertEqual(res.data['openrouter_api_key'], '…1234')
        self.assertNotIn(KEY, json.dumps(res.data, default=str))
        with connection.cursor() as cursor:
            cursor.execute(
                'SELECT openrouter_api_key FROM ai_agent_assistantsettings '
                "WHERE openrouter_api_key != ''"
            )
            self.assertNotIn(KEY, cursor.fetchone()[0])
        # Saving other settings keeps the key.
        self.client.patch(
            url('settings'), {'default_model': 'a/b'}, format='json'
        )
        config = AssistantSettings.objects.get(user=self.user)
        self.assertEqual(config.openrouter_api_key, KEY)

    def test_changed_encryption_key_reads_as_unset(self) -> None:
        self.client.patch(
            url('settings'), {'openrouter_api_key': KEY}, format='json'
        )
        with override_settings(FIELD_ENCRYPTION_KEY='different'):
            res = self.client.get(url('settings'))
        self.assertEqual(res.data['openrouter_api_key'], '')

    def test_moved_tool_stays_moved_after_sync(self) -> None:
        category = self.category()
        tool = Tool.objects.get(user=self.user, key='fetch_web_page')
        res = self.client.post(
            url('tool-move'),
            {'category': category['id'], 'tools': [str(tool.id)]},
            format='json',
        )
        self.assertEqual(res.status_code, 204)
        self.client.get(url('tool-list'))
        tool.refresh_from_db()
        self.assertEqual(str(tool.category_id), category['id'])

    def test_deleting_category_moves_tools_to_general(self) -> None:
        category = ToolCategory.objects.get(user=self.user, key='bible-study')
        ids = list(category.tools.values_list('id', flat=True))
        res = self.client.delete(url('tool-category-detail', category.id))
        self.assertEqual(res.status_code, 204)
        general = ToolCategory.objects.get(user=self.user, key='general')
        self.assertEqual(
            general.tools.filter(id__in=ids).count(), len(ids)
        )
        res = self.client.delete(url('tool-category-detail', general.id))
        self.assertEqual(res.status_code, 400)

    def test_categories_keep_their_saved_order(self) -> None:
        for name, order in (('Aardvark', 9), ('Zebra', 0)):
            self.client.post(
                url('tool-category-list'), {'name': name, 'order': order},
                format='json',
            )
        listed = self.client.get(url('tool-category-list')).data
        self.assertEqual(
            [c['order'] for c in listed], sorted(c['order'] for c in listed)
        )
        self.assertEqual(listed[-1]['name'], 'Aardvark')

    def test_builtin_tools_only_allow_category_and_switch(self) -> None:
        tool = Tool.objects.get(user=self.user, key='fetch_web_page')
        path = url('tool-detail', tool.id)
        ok = self.client.patch(path, {'is_enabled': False}, format='json')
        self.assertEqual(ok.status_code, 200)
        bad = self.client.patch(path, {'name': 'X'}, format='json')
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(self.client.delete(path).status_code, 400)

    def test_http_tool_secrets_stay_hidden_and_survive_edits(self) -> None:
        res = self.client.post(
            url('tool-list'),
            self.http_tool(secret_headers={'X-Key': 'topsecret'}),
            format='json',
        )
        self.assertEqual(res.status_code, 201, res.data)
        self.assertNotIn('topsecret', json.dumps(res.data, default=str))
        self.assertEqual(res.data['secret_header_names'], ['X-Key'])
        self.client.patch(
            url('tool-detail', res.data['id']),
            {'secret_headers': {'X-Key': '', 'X-New': 'v'}},
            format='json',
        )
        stored = Tool.objects.get(id=res.data['id']).secret_headers
        self.assertEqual(
            json.loads(stored), {'X-Key': 'topsecret', 'X-New': 'v'}
        )

    def test_http_tool_rejects_model_controlled_host(self) -> None:
        res = self.client.post(
            url('tool-list'),
            self.http_tool(config={'url': 'https://{{code}}.evil.com/'}),
            format='json',
        )
        self.assertEqual(res.status_code, 400)

    def test_http_tool_encodes_arguments(self) -> None:
        tool = Tool(
            config={
                'method': 'GET', 'url': 'https://x.test/{{code}}',
                'headers': {}, 'timeout': 5,
            }
        )

        class Reply:
            status_code = 200

        with patch.object(
            net, 'request', return_value=(Reply(), 'ok')
        ) as call:
            http_tools.execute(tool, {'code': 'a/../b?c', 'q': 'z'})
        self.assertEqual(call.call_args.args[1], 'https://x.test/a%2F..%2Fb%3Fc')
        self.assertEqual(call.call_args.kwargs['params'], {'q': 'z'})
        with self.assertRaises(ToolError):
            http_tools.execute(tool, {})

    def test_records_of_other_users_are_unreachable(self) -> None:
        self.client.force_authenticate(self.other)
        self.client.get(url('settings'))
        foreign_agent = Agent.objects.get(user=self.user)
        foreign_tool = Tool.objects.filter(user=self.user).first()
        foreign_memory = MemoryStore.objects.get(user=self.user)
        self.assertEqual(
            self.client.get(url('agent-detail', foreign_agent.id)).status_code,
            404,
        )
        for extra in (
            {'tools': [str(foreign_tool.id)]},
            {'memory_mode': 'custom', 'memory': str(foreign_memory.id)},
        ):
            res = self.client.post(
                url('agent-list'), {'name': 'A', **extra}, format='json'
            )
            self.assertEqual(res.status_code, 400)

    def test_endpoints_require_login(self) -> None:
        self.client.force_authenticate(None)
        for name in ('settings', 'agent-list', 'tool-list', 'models'):
            self.assertEqual(self.client.get(url(name)).status_code, 401)

    def test_local_memory_add_list_delete(self) -> None:
        store = MemoryStore.objects.get(user=self.user)
        path = url('memory-items', store.id)
        self.client.post(path, {'content': 'Studies at dawn'}, format='json')
        items = self.client.get(path).data
        self.assertEqual(items[0]['content'], 'Studies at dawn')
        self.client.delete(url('memory-forget', store.id, items[0]['id']))
        self.assertEqual(self.client.get(path).data, [])

    def test_mem0_uses_v3_search_with_filters(self) -> None:
        store = MemoryStore.objects.create(
            user=self.user, name='M', provider='mem0', api_key='m0-key',
            namespace='me',
        )

        class Reply:
            status_code = 200

        from applications.ai_agent.memory import get_provider

        reply = '{"results": [{"id": "1", "memory": "Likes Psalms"}]}'
        with patch.object(
            net, 'request', return_value=(Reply(), reply)
        ) as call:
            found = get_provider(store, 'agent1').search('psalms')
        self.assertEqual(found, ['Likes Psalms'])
        self.assertTrue(call.call_args.args[1].endswith('/v3/memories/search/'))
        self.assertEqual(
            call.call_args.kwargs['json']['filters'], {'user_id': 'me:agent1'}
        )
        self.assertEqual(
            call.call_args.kwargs['headers']['Authorization'], 'Token m0-key'
        )
