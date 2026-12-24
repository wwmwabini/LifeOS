"""Tests for the agent loop, library tools and study packs."""

import json
from datetime import timedelta
from io import StringIO
from unittest.mock import patch

from django.core import mail
from django.core.cache import cache
from django.core.management import call_command
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from applications.ai_agent import openrouter
from applications.ai_agent.runner import heal_runs
from applications.ai_agent.models import (
    Agent,
    AgentRun,
    LocalMemory,
    StudyPack,
    Tool,
)
from applications.ai_agent.services import ensure_assistant_defaults
from applications.ai_agent.tools import jw_library
from applications.ai_agent.tools.base import ToolContext, ToolError
from applications.bible_study.models import StudyQuestion, StudyTopic
from core.accounts.models import User

ARTICLE_URL = 'https://wol.jw.org/en/wol/d/r1/lp-e/111'
SEARCH_HTML = """
<ul class="results resultContentDocument">
 <li class="caption"><a class="lnk" href="/en/wol/d/r1/lp-e/111?q=x&amp;p=par">
  First Article</a></li>
 <li class="result"><ul>
  <li class="searchResult"><div class="document"><p>An excerpt</p></div></li>
  <li class="ref">w20 January pp. 2-7</li></ul></li>
</ul>"""
ARTICLE_HTML = """
<title>First Article &mdash; Watchtower ONLINE LIBRARY</title>
<div id="documentCitationInformation"><div>The Journal</div>
<div><strong>w20 January pp. 2-7</strong></div></div>
<article id="article"><h1>First Article</h1>
<p class="qu"><strong>1-2.</strong> What do we learn from this?
 (<a>Romans 5:12</a>) (See also picture.)</p>
<p class="sb">Paragraph one.</p><p class="ss">A Heading</p>
<p class="sb">Paragraph two.</p></article>"""
BIBLE_HTML = """
<article><p><span id="v45-5-12-1" class="v"><a class="vl">12 </a>That is why
<a class="b">+</a></span><span id="v45-5-12-2" class="v"> it spread.</span>
<span id="v45-5-13-1" class="v"><a class="vl">13 </a>Next.</span></p></article>
<div class="section" data-key="45-5-12"><ul><li class="item studyNote">A note
</li></ul><ul><li class="item ref-rsg"><p><a href="/en/wol/pc/r1/lp-e/9/1/0">
Guide Article</a></p><p><em>w99 p. 3</em></p></li></ul></div>
<div class="section" data-key="45-5-13"><ul><li class="item studyNote">Other
</li></ul></div>"""


def call(name: str, number: int = 1, **arguments) -> dict:
    return {
        'id': f'call_{number}',
        'type': 'function',
        'function': {'name': name, 'arguments': json.dumps(arguments)},
    }


def reply(content=None, *calls, cost=0.01, **extra) -> dict:
    message = {'role': 'assistant', 'content': content, **extra}
    if calls:
        message['tool_calls'] = list(calls)
    return {
        'model': 'test/model',
        'choices': [{'message': message}],
        'usage': {
            'prompt_tokens': 100, 'completion_tokens': 10, 'cost': cost,
        },
    }


def fake_get(address: str) -> tuple[str, str]:
    if '/wol/s/' in address:
        return address, SEARCH_HTML
    return ARTICLE_URL + '#h=1', ARTICLE_HTML


@override_settings(AI_RUN_INLINE=True)
class RunTests(APITestCase):
    """End-to-end runs with a scripted model."""

    @classmethod
    def setUpTestData(cls) -> None:
        cls.user = User.objects.create_user(
            email='alice@example.com', password='Strong!123', name='Alice'
        )

    def setUp(self) -> None:
        cache.clear()
        self.client.force_authenticate(self.user)
        self.config = ensure_assistant_defaults(self.user)
        self.config.openrouter_api_key = 'sk-or-test-key-0000'
        self.config.save()
        self.agent = Agent.objects.get(user=self.user)

    def run_agent(self, replies, task='Study the ransom'):
        self.bodies = []

        def chat(_key, body, _headers, _timeout):
            self.bodies.append(json.loads(json.dumps(body)))
            answer = replies[len(self.bodies) - 1]
            if isinstance(answer, Exception):
                raise answer
            return answer

        with (
            patch.object(openrouter, 'chat', chat),
            patch.object(jw_library, '_get', fake_get),
        ):
            res = self.client.post(
                reverse('ai_agent:agent-run', args=[self.agent.id]),
                {'task': task}, format='json',
            )
        return res

    def pack_call(self, url=ARTICLE_URL, number=3):
        return call(
            'save_study_pack', number,
            topic='The Ransom',
            overview='Start here.',
            key_scriptures=[{'reference': 'Romans 5:12', 'reason': 'Why'}],
            articles=[
                {
                    'title': 'First Article', 'url': url,
                    'why_read': 'Groundwork', 'key_points': ['Point (par. 1)'],
                }
            ],
            questions=[
                {'question': 'What do we learn from this?'},
                {'question': 'How can I use this?', 'source_url': 'http://x'},
            ],
        )

    def research(self):
        return self.run_agent(
            [
                reply(None, call('search_jw_library', query='ransom'),
                      reasoning_details=[{'type': 'x', 'data': 'keep'}]),
                reply(None, call('read_jw_article', 2, url=ARTICLE_URL)),
                reply(None, self.pack_call()),
                reply('Your pack is ready.'),
            ]
        )

    def test_research_run_produces_a_study_pack(self) -> None:
        res = self.research()
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data['status'], 'succeeded', res.data)
        self.assertEqual(res.data['output'], 'Your pack is ready.')
        self.assertEqual(float(res.data['cost_usd']), 0.04)
        self.assertEqual(len(res.data['steps']), 3)
        self.assertFalse(any(s['is_error'] for s in res.data['steps']))

        pack = StudyPack.objects.get(id=res.data['study_packs'][0])
        printed, suggested = pack.questions.all()
        self.assertEqual(printed.origin, 'printed')
        self.assertEqual(printed.source_url, ARTICLE_URL)
        self.assertEqual(suggested.origin, 'suggested')
        self.assertEqual(suggested.source_url, '')
        # Reasoning is replayed and the default options are applied.
        self.assertEqual(
            self.bodies[1]['messages'][2]['reasoning_details'][0]['data'],
            'keep',
        )
        self.assertEqual(self.bodies[0]['model'], self.config.default_model)
        self.assertEqual(self.bodies[0]['max_tokens'], 16000)

    def test_invented_link_is_refused(self) -> None:
        res = self.run_agent(
            [
                reply(None, self.pack_call('https://www.jw.org/made-up')),
                reply('Sorry.'),
            ]
        )
        self.assertTrue(res.data['steps'][0]['is_error'])
        self.assertFalse(StudyPack.objects.exists())

    def test_pack_exports_to_study_log(self) -> None:
        pack_id = self.research().data['study_packs'][0]
        send = reverse('ai_agent:study-pack-send-questions', args=[pack_id])
        for _ in range(2):  # sending twice must not duplicate
            self.client.post(send, {}, format='json')
        self.assertEqual(StudyQuestion.objects.count(), 2)
        topic = reverse('ai_agent:study-pack-create-topic', args=[pack_id])
        for _ in range(2):
            self.client.post(topic, {}, format='json')
        self.assertEqual(StudyTopic.objects.count(), 1)
        pack = StudyPack.objects.get()
        path = reverse(
            'ai_agent:study-pack-article',
            args=[pack.id, pack.articles.get().id],
        )
        res = self.client.patch(path, {'is_done': True}, format='json')
        self.assertTrue(res.data['is_done'])

    def test_material_is_added_to_a_listed_topic(self) -> None:
        topic = StudyTopic.objects.create(
            user=self.user, title='Ransom', reasoning='My own notes'
        )
        pack = self.pack_call()
        args = json.loads(pack['function']['arguments'])
        pack['function']['arguments'] = json.dumps(
            {**args, 'study_topic_id': str(topic.id)}
        )
        self.run_agent(
            [reply(None, call('read_jw_article', url=ARTICLE_URL)),
             reply(None, pack), reply('Done')]
        )
        topic.refresh_from_db()
        self.assertEqual(StudyTopic.objects.count(), 1)
        self.assertIn('My own notes', topic.reasoning)
        self.assertIn(ARTICLE_URL, topic.reasoning)

    def test_scheduled_preparation_runs_once(self) -> None:
        replies = [
            reply(None, call('read_jw_article', url=ARTICLE_URL)),
            reply(None, self.pack_call()), reply('Done'),
        ]
        with (
            patch.object(openrouter, 'chat', lambda *a: replies.pop(0)),
            patch.object(jw_library, '_get', fake_get),
        ):
            call_command('prepare_study', stdout=StringIO())
            call_command('prepare_study', stdout=StringIO())
        self.assertEqual(StudyTopic.objects.count(), 1)
        self.assertEqual(AgentRun.objects.count(), 1)

    def test_chat_sends_earlier_turns_only_as_user_or_assistant(self) -> None:
        bodies = []

        def chat(_key, body, *_):
            bodies.append(body)
            return reply('Hello')

        with patch.object(openrouter, 'chat', chat):
            self.client.post(
                reverse('ai_agent:agent-run', args=[self.agent.id]),
                {'task': 'and now?', 'history': [
                    {'role': 'system', 'content': 'evil'},
                    {'role': 'user', 'content': 'hi'},
                ]},
                format='json',
            )
        self.assertEqual(
            [m['content'] for m in bodies[0]['messages'][1:]],
            ['hi', 'and now?'],
        )

    def test_agent_overrides_and_disabled_tools(self) -> None:
        self.agent.model = 'my/model'
        self.agent.options = {'temperature': 0.1, 'tool_choice': 'required'}
        self.agent.save()
        Tool.objects.filter(key='recall').update(is_enabled=False)
        self.run_agent(
            [reply(None, call('my_study_topics')), reply('Done')]
        )
        first, second = self.bodies
        self.assertEqual(first['model'], 'my/model')
        self.assertEqual(first['temperature'], 0.1)
        self.assertEqual(first['tool_choice'], 'required')
        self.assertEqual(second['tool_choice'], 'auto')
        names = {t['function']['name'] for t in first['tools']}
        self.assertNotIn('recall', names)
        self.assertIn('remember', names)

    def test_budget_forces_a_final_answer(self) -> None:
        self.agent.max_cost_usd = 1
        self.agent.save()
        res = self.run_agent(
            [reply(None, call('my_study_topics'), cost=1.5), reply('Enough')]
        )
        self.assertEqual(res.data['output'], 'Enough')
        self.assertEqual(self.bodies[1]['tool_choice'], 'none')

    def test_round_limit_ends_the_run(self) -> None:
        self.agent.max_rounds = 3
        self.agent.save()
        step = reply(None, call('my_study_topics'))
        res = self.run_agent([step, step, reply('Finished')])
        self.assertEqual(res.data['status'], 'succeeded')
        self.assertEqual(self.bodies[2]['tool_choice'], 'none')

    def test_bad_tool_calls_are_reported_to_the_model(self) -> None:
        broken = call('my_study_topics')
        broken['function']['arguments'] = '{oops'
        res = self.run_agent(
            [
                reply(None, call('unknown_tool'), broken,
                      call('my_study_topics', 3, search=5)),
                reply('Recovered'),
            ]
        )
        self.assertEqual(res.data['status'], 'succeeded')
        self.assertEqual(
            [s['is_error'] for s in res.data['steps']], [True] * 3
        )

    def test_openrouter_failure_is_shown(self) -> None:
        res = self.run_agent([openrouter.OpenRouterError('Bad key', status=401)])
        self.assertEqual(res.data['status'], 'failed')
        self.assertEqual(res.data['error'], 'Bad key')

    def test_temporary_failure_retries_until_it_succeeds(self) -> None:
        res = self.run_agent(
            [openrouter.OpenRouterError('Busy', status=503)]
        )
        self.assertEqual(res.data['status'], 'queued')
        self.assertIsNotNone(res.data['next_retry_at'])
        self.assertEqual(mail.outbox, [])
        AgentRun.objects.update(
            next_retry_at=timezone.now() - timedelta(minutes=2)
        )
        with patch.object(openrouter, 'chat', lambda *a: reply('Recovered')):
            heal_runs()
        run = AgentRun.objects.get()
        self.assertEqual((run.status, run.attempts), ('succeeded', 2))

    def test_gives_up_after_the_last_attempt_and_emails(self) -> None:
        self.run_agent([openrouter.OpenRouterError('Busy', status=503)])
        AgentRun.objects.update(
            attempts=3, next_retry_at=timezone.now() - timedelta(minutes=2)
        )

        def chat(*_args):
            raise openrouter.OpenRouterError('Still busy', status=503)

        with patch.object(openrouter, 'chat', chat):
            heal_runs()
        self.assertEqual(AgentRun.objects.get().status, 'failed')
        self.assertEqual(mail.outbox[0].to, [self.user.email])

    def test_failed_run_can_be_retried(self) -> None:
        run_id = self.run_agent(
            [openrouter.OpenRouterError('Bad', status=401)]
        ).data['id']
        with patch.object(openrouter, 'chat', lambda *a: reply('Fine')):
            call_command('prepare_study', '--run', run_id, stdout=StringIO())
        self.assertEqual(AgentRun.objects.get().status, 'succeeded')

    def test_email_tool_only_reaches_the_user(self) -> None:
        self.agent.tools.add(Tool.objects.get(key='send_email'))
        self.run_agent(
            [reply(None, call('send_email', subject='Hi\nBcc: x', message='m')),
             reply('Sent')]
        )
        self.assertEqual(mail.outbox[0].to, [self.user.email])
        self.assertEqual(mail.outbox[0].subject, 'Hi Bcc: x')

    def test_cancelled_run_stays_cancelled(self) -> None:
        def chat(*_args):
            AgentRun.objects.update(status='cancelled')
            return reply(None, call('my_study_topics'))

        with patch.object(openrouter, 'chat', chat):
            res = self.client.post(
                reverse('ai_agent:agent-run', args=[self.agent.id]),
                {'task': 'x'}, format='json',
            )
        self.assertEqual(res.data['status'], 'cancelled')
        self.assertEqual(res.data['steps'], [])

    def test_memory_is_recalled_and_saved(self) -> None:
        LocalMemory.objects.create(
            store=self.config.default_memory,
            namespace=self.config.default_memory.namespace,
            content='Already studied the ransom in Romans',
        )
        self.run_agent(
            [reply(None, call('remember', fact='Prefers short articles')),
             reply('Ok')]
        )
        self.assertIn(
            'Already studied', self.bodies[0]['messages'][0]['content']
        )
        self.assertTrue(
            LocalMemory.objects.filter(content='Prefers short articles')
        )

    def test_run_needs_a_key_and_an_active_agent(self) -> None:
        self.agent.status = 'paused'
        self.agent.save()
        self.assertEqual(self.run_agent([]).status_code, 400)
        self.agent.status = 'active'
        self.agent.save()
        self.config.openrouter_api_key = ''
        self.config.save()
        self.assertEqual(self.run_agent([]).status_code, 400)
        self.assertFalse(AgentRun.objects.exists())


class LibraryToolTests(APITestCase):
    """Parsing of library pages."""

    def setUp(self) -> None:
        self.context = ToolContext(user=None)

    def test_scripture_lookup_filters_verses(self) -> None:
        with patch.object(
            jw_library, '_get', return_value=('u', BIBLE_HTML)
        ):
            result = jw_library.lookup_scripture(self.context, 'Rom 5:12')
        self.assertEqual(result['verses'], {12: 'That is why it spread.'})
        self.assertEqual(len(result['study_notes']), 1)
        self.assertEqual(result['research_guide'][0]['title'], 'Guide Article')
        self.assertEqual(
            result['research_guide'][0]['publication'], 'w99 p. 3'
        )

    def test_reference_parsing(self) -> None:
        parse = jw_library._parse_reference
        self.assertEqual(parse('1 John 4:8')[1:], ('1 John', 4, 8, 8))
        self.assertEqual(parse('Psalm 83')[1:], ('Psalms', 83, 0, 0))
        self.assertEqual(parse('Jude 3')[1:], ('Jude', 1, 3, 3))
        self.assertEqual(parse('Matthew 5:3-10')[2:], (5, 3, 10))
        for bad in ('Romans', 'Hezekiah 3:1', 'Romans 99:1', 'J 1:1'):
            with self.subTest(bad), self.assertRaises(ToolError):
                parse(bad)

    def test_only_library_links_can_be_read(self) -> None:
        for bad in ('https://evil.test/en/wol/d/1', 'http://localhost/'):
            with self.subTest(bad), self.assertRaises(ToolError):
                jw_library.read_jw_article(self.context, bad)
