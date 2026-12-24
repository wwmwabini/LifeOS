import { BIBLE_BOOKS } from '../data/bibleBooks';

export function formatStudyDate(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;

  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';

  return target.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function parsePassageToBookAndChapters(passage: string): {
  bookId?: string;
  chapters: number[];
} {
  const cleaned = passage.trim();
  if (!cleaned) return { chapters: [] };

  const sortedBooks = [...BIBLE_BOOKS].sort((a, b) => b.name.length - a.name.length);
  const lower = cleaned.toLowerCase();

  let matchedBook = sortedBooks.find(
    (b) =>
      lower.startsWith(b.name.toLowerCase()) ||
      lower.startsWith(b.shortName.toLowerCase() + ' ')
  );

  if (!matchedBook && lower.startsWith('psalm ')) {
    matchedBook = BIBLE_BOOKS.find((b) => b.id === 'psalms');
  }

  if (!matchedBook) {
    return { chapters: [] };
  }

  const withoutBook = cleaned
    .replace(new RegExp(`^${matchedBook.name}`, 'i'), '')
    .replace(new RegExp(`^${matchedBook.shortName}`, 'i'), '')
    .replace(/^psalm\s+/i, '')
    .trim();

  if (!withoutBook) {
    return { bookId: matchedBook.id, chapters: [] };
  }

  const chapterPart = withoutBook.split(':')[0];
  const chapters = new Set<number>();

  const segments = chapterPart.split(',');
  for (const seg of segments) {
    const rangeMatch = seg.trim().match(/^(\d+)\s*[-–—]\s*(\d+)$/);
    if (rangeMatch) {
      const start = Math.max(1, parseInt(rangeMatch[1], 10));
      const end = Math.min(matchedBook.chapters, parseInt(rangeMatch[2], 10));
      for (let c = start; c <= end; c++) {
        chapters.add(c);
      }
    } else {
      const singleMatch = seg.trim().match(/^(\d+)/);
      if (singleMatch) {
        const ch = parseInt(singleMatch[1], 10);
        if (ch >= 1 && ch <= matchedBook.chapters) {
          chapters.add(ch);
        }
      }
    }
  }

  return {
    bookId: matchedBook.id,
    chapters: Array.from(chapters).sort((a, b) => a - b),
  };
}

export function formatChaptersSummary(chapters: number[]): string {
  if (!chapters || chapters.length === 0) return 'No chapters';
  if (chapters.length === 1) return `Ch. ${chapters[0]}`;
  const sorted = [...chapters].sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
  return `Ch. ${ranges.join(', ')}`;
}
