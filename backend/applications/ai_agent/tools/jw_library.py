"""Research tools for Watchtower Online Library (wol.jw.org).

The library carries the publications found on jw.org and, unlike jw.org's own
search, permits automated reading as long as requests are spaced a second
apart (see its robots.txt), which ``_get`` enforces. Pages are cached for a
day so repeated research does not reload them.
"""

import hashlib
import re
import threading
import time
from urllib.parse import urlencode, urljoin, urlsplit

from bs4 import BeautifulSoup, Tag
from django.core.cache import cache

from applications.bible_study.constants import BIBLE_BOOKS

from .. import net
from .base import ToolContext, ToolError, param, tool

CATEGORY = 'JW Library Research'
HOST = 'wol.jw.org'
BASE = f'https://{HOST}'
LIBRARY = 'r1/lp-e'  # English publications
PAGE_CHARS = 12000
CACHE_SECONDS = 24 * 3600

PUBLICATIONS = {
    'watchtower': 'w',
    'awake': 'g',
    'books': 'bk',
    'insight': 'it',
    'meeting_workbook': 'mwb',
    'brochures': 'brch',
    'bible': 'bi',
}

_lock = threading.Lock()
_last_request = 0.0


def _get(url: str) -> tuple[str, str]:
    """Fetch a library page politely; return its final URL and HTML."""
    global _last_request
    key = 'wol:' + hashlib.sha256(url.encode()).hexdigest()
    cached = cache.get(key)
    if cached:
        return cached
    with _lock:
        wait = _last_request + 1.0 - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        try:
            response, text = net.request('GET', url, follow_redirects=True)
        except net.FetchError as exc:
            raise ToolError(str(exc)) from exc
        finally:
            _last_request = time.monotonic()
    if response.status_code == 404:
        raise ToolError('That page does not exist in the library.')
    if response.status_code != 200:
        raise ToolError(
            f'The library answered with HTTP {response.status_code}.'
        )
    result = (response.url, text)
    cache.set(key, result, CACHE_SECONDS)
    return result


def _text(node: Tag | None) -> str:
    if node is None:
        return ''
    text = node.get_text().replace('\u200b', '').replace('\u200e', '')
    return re.sub(r'\s+', ' ', text).strip()


def _document_url(href: str) -> str:
    """Return the shareable address of a document, without search terms."""
    parts = urlsplit(urljoin(BASE, href))
    return f'{BASE}{parts.path}'


def normalise_question(text: str) -> str:
    """Reduce a question to comparable words."""
    # Printed questions start with paragraph numbers and may end with
    # "(See also picture.)" or a scripture reference.
    text = re.sub(r'^[\s\d,.\-–]+', '', text)
    text = re.sub(r'\([^)]*(?:\d+:\d+|picture|box)[^)]*\)', ' ', text)
    return ' '.join(re.findall(r'\w+', text.lower()))


@tool(CATEGORY, 'Search JW publications', {
    'query': param(
        'string',
        'Search words. Supports "exact phrase", & (and), | (or), ! (not). '
        'Short queries work best.',
    ),
    'publication': param(
        'string', 'Limit to one kind of publication', required=False,
        enum=sorted(PUBLICATIONS),
    ),
    'sort': param(
        'string', 'Order of results', required=False,
        enum=['relevance', 'newest', 'oldest'],
    ),
})
def search_jw_library(
    ctx: ToolContext,
    query: str,
    publication: str = '',
    sort: str = 'relevance',
) -> dict:
    """Search the publications of Jehovah's Witnesses (Watchtower Online
    Library, the reference library of jw.org) for articles on a subject.
    Returns titles, links, issue references and matching excerpts. Open
    promising results with read_jw_article before relying on them."""
    terms = [
        ('q', query),
        ('p', 'par'),
        ('r', 'occ' if sort == 'relevance' else sort),
        ('st', 'a'),
    ]
    if publication:
        if publication not in PUBLICATIONS:
            raise ToolError(f'Unknown publication type: {publication}.')
        terms.append(('fc[]', PUBLICATIONS[publication]))
    _, html = _get(f'{BASE}/en/wol/s/{LIBRARY}?{urlencode(terms)}')
    soup = BeautifulSoup(html, 'html.parser')

    def entries(selector: str, limit: int) -> list[dict]:
        found = []
        for block in soup.select(selector):
            link = block.select_one('li.caption a.lnk')
            if link is None:
                continue
            url, title = _document_url(link['href']), _text(link)
            ctx.sources[url] = title
            entry = {
                'title': title,
                'url': url,
                'publication': _text(block.select_one('li.ref')),
            }
            excerpt = _text(block.select_one('li.searchResult .document'))
            if excerpt:
                entry['excerpt'] = excerpt[:400]
            found.append(entry)
            if len(found) == limit:
                break
        return found

    subjects = entries('ul.resultContentTopic', 6)
    articles = entries('ul.resultContentDocument', 20)
    if not subjects and not articles:
        return {'message': 'Nothing found. Try fewer or different words.'}
    return {'subject_entries': subjects, 'articles': articles}


@tool(CATEGORY, 'Read a JW article', {
    'url': param('string', 'A wol.jw.org address from another tool'),
    'part': param(
        'integer', 'Which part of a long article, from 1', required=False,
        minimum=1,
    ),
})
def read_jw_article(ctx: ToolContext, url: str, part: int = 1) -> dict:
    """Open an article from Watchtower Online Library. Returns its text and
    the study questions printed in it."""
    parts = urlsplit(url)
    if parts.hostname != HOST or not parts.path.startswith('/en/wol/'):
        raise ToolError(
            'Only English wol.jw.org article links can be opened here.'
        )
    final_url, html = _get(f'{BASE}{parts.path}')
    soup = BeautifulSoup(html, 'html.parser')
    article = soup.select_one('article#article')
    if article is None:
        raise ToolError('That page is not an article.')
    canonical = _document_url(final_url)
    title = (
        _text(soup.title).replace('— Watchtower ONLINE LIBRARY', '').strip()
    )
    citation = [
        _text(node)
        for node in soup.select('#documentCitationInformation > div')
    ]

    lines, questions = [], []
    for node in article.select('h1, h2, h3, h4, p, li'):
        if node.find_parent(['p', 'li']):
            continue
        text = _text(node)
        if not text:
            continue
        if 'qu' in (node.get('class') or []):
            questions.append(text)
            ctx.printed_questions[normalise_question(text)] = (
                canonical, title,
            )
        elif node.name.startswith('h') or 'ss' in (node.get('class') or []):
            lines.append(f'## {text}')
        else:
            lines.append(text)
    ctx.sources[canonical] = title
    # A citation link redirects to its article; both now count as opened.
    ctx.sources[_document_url(url)] = title

    body = '\n'.join(lines)
    total = max(1, -(-len(body) // PAGE_CHARS))
    if part > total:
        raise ToolError(f'This article only has {total} part(s).')
    result = {
        'title': title,
        'url': canonical,
        'publication': ', '.join(filter(None, citation)),
        'text': body[(part - 1) * PAGE_CHARS : part * PAGE_CHARS],
        'part': part,
        'parts': total,
    }
    if part == 1:
        result['printed_study_questions'] = questions
    return result


def _parse_reference(reference: str) -> tuple[int, str, int, int, int]:
    """Return book number, name, chapter, first and last verse."""
    match = re.fullmatch(
        r'\s*([1-3]?\s*[A-Za-z][A-Za-z .]*?)\.?\s+(\d+)'
        r'(?:\s*:\s*(\d+)(?:\s*[-–]\s*(\d+))?)?\s*',
        reference,
    )
    if not match:
        raise ToolError('Use a reference such as "Romans 5:12" or "Ps 83".')

    def squash(value: str) -> str:
        return re.sub(r'[\s.]', '', value).lower()

    wanted = squash(match[1])
    exact = [
        book for book in BIBLE_BOOKS
        if wanted in (squash(book['name']), squash(book['short_name']))
    ]
    books = exact or [
        book for book in BIBLE_BOOKS
        if squash(book['name']).startswith(wanted)
    ]
    if len(books) != 1:
        raise ToolError(f'Unclear Bible book: "{match[1]}". Spell it out.')
    book = books[0]
    chapter, first = int(match[2]), int(match[3] or 0)
    if book['chapters'] == 1 and not match[3]:  # "Jude 3" is a verse
        chapter, first = 1, chapter
    if not 1 <= chapter <= book['chapters']:
        raise ToolError(f'{book["name"]} has {book["chapters"]} chapter(s).')
    last = int(match[4] or first)
    return book['order'], book['name'], chapter, first, max(first, last)


@tool(CATEGORY, 'Look up a scripture', {
    'reference': param(
        'string', 'e.g. "Romans 5:12", "Matthew 5:3-10" or "Psalm 83"'
    ),
})
def lookup_scripture(ctx: ToolContext, reference: str) -> dict:
    """Read Bible verses from the New World Translation (Study Edition) with
    their study notes and the articles the Watchtower Research Guide lists
    for them. The best starting point when a topic is tied to a passage."""
    number, name, chapter, first, last = _parse_reference(reference)
    url = f'{BASE}/en/wol/b/{LIBRARY}/nwtsty/{number}/{chapter}'
    _, html = _get(url)
    soup = BeautifulSoup(html, 'html.parser')

    verses: dict[int, str] = {}
    for span in soup.select('article span.v[id]'):
        found = re.fullmatch(r'v\d+-\d+-(\d+)-\d+', span['id'])
        if not found:
            continue
        verse = int(found[1])
        if first and not first <= verse <= last:
            continue
        for marker in span.select('a.b, a.fn, a.vl, a.cl, sup'):
            marker.decompose()
        verses[verse] = f'{verses.get(verse, "")} {_text(span)}'.strip()
    if not verses:
        raise ToolError('Those verses were not found.')

    notes, guide = [], []
    for section in soup.select('div.section[data-key]'):
        key = section['data-key'].split('-')
        if len(key) != 3 or not key[2].isdigit():
            continue
        verse = int(key[2])
        if first and not first <= verse <= last:
            continue
        for note in section.select('li.studyNote'):
            notes.append({'verse': verse, 'note': _text(note)[:1200]})
        for item in section.select('li.ref-rsg'):
            links = item.select('a[href]')
            sources = item.select('em')
            for index, link in enumerate(links):
                target, title = _document_url(link['href']), _text(link)
                ctx.sources[target] = title
                guide.append(
                    {
                        'verse': verse,
                        'title': title,
                        'url': target,
                        'publication': (
                            _text(sources[index])
                            if len(sources) == len(links)
                            else ''
                        ),
                    }
                )
    ctx.sources[url] = f'{name} {chapter}'
    return {
        'reference': f'{name} {chapter}',
        'url': url,
        'verses': verses,
        'study_notes': notes[:25],
        'research_guide': guide[:40],
    }
