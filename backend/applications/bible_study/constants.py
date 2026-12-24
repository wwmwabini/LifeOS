"""Canonical 66-book Bible catalog and validation helpers."""

from typing import TypedDict


class BibleBookSeed(TypedDict):
    """Schema for a canonical Bible book entry."""

    id: str
    order: int
    name: str
    short_name: str
    chapters: int
    testament: str
    category: str


def _book(
    order: int,
    book_id: str,
    name: str,
    short_name: str,
    chapters: int,
    testament: str,
    category: str,
) -> BibleBookSeed:
    return {
        'id': book_id,
        'order': order,
        'name': name,
        'short_name': short_name,
        'chapters': chapters,
        'testament': testament,
        'category': category,
    }


HEBREW = 'Hebrew-Aramaic'
GREEK = 'Christian Greek'

BIBLE_BOOKS: tuple[BibleBookSeed, ...] = (
    _book(1, 'genesis', 'Genesis', 'Gen', 50, HEBREW, 'Pentateuch'),
    _book(2, 'exodus', 'Exodus', 'Ex', 40, HEBREW, 'Pentateuch'),
    _book(3, 'leviticus', 'Leviticus', 'Lev', 27, HEBREW, 'Pentateuch'),
    _book(4, 'numbers', 'Numbers', 'Num', 36, HEBREW, 'Pentateuch'),
    _book(5, 'deuteronomy', 'Deuteronomy', 'Deut', 34, HEBREW, 'Pentateuch'),
    _book(6, 'joshua', 'Joshua', 'Josh', 24, HEBREW, 'Historical'),
    _book(7, 'judges', 'Judges', 'Judg', 21, HEBREW, 'Historical'),
    _book(8, 'ruth', 'Ruth', 'Ruth', 4, HEBREW, 'Historical'),
    _book(9, '1-samuel', '1 Samuel', '1 Sam', 31, HEBREW, 'Historical'),
    _book(10, '2-samuel', '2 Samuel', '2 Sam', 24, HEBREW, 'Historical'),
    _book(11, '1-kings', '1 Kings', '1 Ki', 22, HEBREW, 'Historical'),
    _book(12, '2-kings', '2 Kings', '2 Ki', 25, HEBREW, 'Historical'),
    _book(
        13,
        '1-chronicles',
        '1 Chronicles',
        '1 Chron',
        29,
        HEBREW,
        'Historical',
    ),
    _book(
        14,
        '2-chronicles',
        '2 Chronicles',
        '2 Chron',
        36,
        HEBREW,
        'Historical',
    ),
    _book(15, 'ezra', 'Ezra', 'Ezra', 10, HEBREW, 'Historical'),
    _book(16, 'nehemiah', 'Nehemiah', 'Neh', 13, HEBREW, 'Historical'),
    _book(17, 'esther', 'Esther', 'Es', 10, HEBREW, 'Historical'),
    _book(18, 'job', 'Job', 'Job', 42, HEBREW, 'Poetic & Wisdom'),
    _book(19, 'psalms', 'Psalms', 'Ps', 150, HEBREW, 'Poetic & Wisdom'),
    _book(20, 'proverbs', 'Proverbs', 'Prov', 31, HEBREW, 'Poetic & Wisdom'),
    _book(
        21,
        'ecclesiastes',
        'Ecclesiastes',
        'Eccl',
        12,
        HEBREW,
        'Poetic & Wisdom',
    ),
    _book(
        22,
        'song-of-solomon',
        'Song of Solomon',
        'Song',
        8,
        HEBREW,
        'Poetic & Wisdom',
    ),
    _book(23, 'isaiah', 'Isaiah', 'Isa', 66, HEBREW, 'Major Prophets'),
    _book(24, 'jeremiah', 'Jeremiah', 'Jer', 52, HEBREW, 'Major Prophets'),
    _book(
        25,
        'lamentations',
        'Lamentations',
        'Lam',
        5,
        HEBREW,
        'Major Prophets',
    ),
    _book(26, 'ezekiel', 'Ezekiel', 'Ezek', 48, HEBREW, 'Major Prophets'),
    _book(27, 'daniel', 'Daniel', 'Dan', 12, HEBREW, 'Major Prophets'),
    _book(28, 'hosea', 'Hosea', 'Hos', 14, HEBREW, 'Minor Prophets'),
    _book(29, 'joel', 'Joel', 'Joel', 3, HEBREW, 'Minor Prophets'),
    _book(30, 'amos', 'Amos', 'Amos', 9, HEBREW, 'Minor Prophets'),
    _book(31, 'obadiah', 'Obadiah', 'Obad', 1, HEBREW, 'Minor Prophets'),
    _book(32, 'jonah', 'Jonah', 'Jonah', 4, HEBREW, 'Minor Prophets'),
    _book(33, 'micah', 'Micah', 'Mic', 7, HEBREW, 'Minor Prophets'),
    _book(34, 'nahum', 'Nahum', 'Nah', 3, HEBREW, 'Minor Prophets'),
    _book(35, 'habakkuk', 'Habakkuk', 'Hab', 3, HEBREW, 'Minor Prophets'),
    _book(36, 'zephaniah', 'Zephaniah', 'Zeph', 3, HEBREW, 'Minor Prophets'),
    _book(37, 'haggai', 'Haggai', 'Hag', 2, HEBREW, 'Minor Prophets'),
    _book(38, 'zechariah', 'Zechariah', 'Zech', 14, HEBREW, 'Minor Prophets'),
    _book(39, 'malachi', 'Malachi', 'Mal', 4, HEBREW, 'Minor Prophets'),
    _book(40, 'matthew', 'Matthew', 'Matt', 28, GREEK, 'Gospels & Acts'),
    _book(41, 'mark', 'Mark', 'Mark', 16, GREEK, 'Gospels & Acts'),
    _book(42, 'luke', 'Luke', 'Luke', 24, GREEK, 'Gospels & Acts'),
    _book(43, 'john', 'John', 'John', 21, GREEK, 'Gospels & Acts'),
    _book(44, 'acts', 'Acts', 'Acts', 28, GREEK, 'Gospels & Acts'),
    _book(45, 'romans', 'Romans', 'Rom', 16, GREEK, 'Letters'),
    _book(46, '1-corinthians', '1 Corinthians', '1 Cor', 16, GREEK, 'Letters'),
    _book(47, '2-corinthians', '2 Corinthians', '2 Cor', 13, GREEK, 'Letters'),
    _book(48, 'galatians', 'Galatians', 'Gal', 6, GREEK, 'Letters'),
    _book(49, 'ephesians', 'Ephesians', 'Eph', 6, GREEK, 'Letters'),
    _book(50, 'philippians', 'Philippians', 'Phil', 4, GREEK, 'Letters'),
    _book(51, 'colossians', 'Colossians', 'Col', 4, GREEK, 'Letters'),
    _book(
        52,
        '1-thessalonians',
        '1 Thessalonians',
        '1 Thess',
        5,
        GREEK,
        'Letters',
    ),
    _book(
        53,
        '2-thessalonians',
        '2 Thessalonians',
        '2 Thess',
        3,
        GREEK,
        'Letters',
    ),
    _book(54, '1-timothy', '1 Timothy', '1 Tim', 6, GREEK, 'Letters'),
    _book(55, '2-timothy', '2 Timothy', '2 Tim', 4, GREEK, 'Letters'),
    _book(56, 'titus', 'Titus', 'Titus', 3, GREEK, 'Letters'),
    _book(57, 'philemon', 'Philemon', 'Philem', 1, GREEK, 'Letters'),
    _book(58, 'hebrews', 'Hebrews', 'Heb', 13, GREEK, 'Letters'),
    _book(59, 'james', 'James', 'Jas', 5, GREEK, 'Letters'),
    _book(60, '1-peter', '1 Peter', '1 Pet', 5, GREEK, 'Letters'),
    _book(61, '2-peter', '2 Peter', '2 Pet', 3, GREEK, 'Letters'),
    _book(62, '1-john', '1 John', '1 John', 5, GREEK, 'Letters'),
    _book(63, '2-john', '2 John', '2 John', 1, GREEK, 'Letters'),
    _book(64, '3-john', '3 John', '3 John', 1, GREEK, 'Letters'),
    _book(65, 'jude', 'Jude', 'Jude', 1, GREEK, 'Letters'),
    _book(66, 'revelation', 'Revelation', 'Rev', 22, GREEK, 'Revelation'),
)

BIBLE_BOOK_CHAPTERS: dict[str, int] = {
    b['id']: b['chapters'] for b in BIBLE_BOOKS
}
TOTAL_BIBLE_CHAPTERS: int = sum(BIBLE_BOOK_CHAPTERS.values())


def normalize_chapters(
    chapters: list[int],
    book_id: str | None = None,
) -> list[int]:
    """Return sorted unique chapter numbers validated against book limits."""
    max_chapter = BIBLE_BOOK_CHAPTERS.get(book_id, 150) if book_id else 150
    cleaned: set[int] = set()
    for item in chapters:
        if not isinstance(item, int) or isinstance(item, bool):
            raise ValueError('Chapter numbers must be integers.')
        if item < 1 or item > max_chapter:
            raise ValueError(
                f'Chapter {item} is out of range (1..{max_chapter}).'
            )
        cleaned.add(item)
    return sorted(cleaned)
