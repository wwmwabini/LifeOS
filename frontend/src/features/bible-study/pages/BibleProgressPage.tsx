import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Download,
  Edit3,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { BIBLE_BOOKS, TOTAL_BIBLE_CHAPTERS } from '../data/bibleBooks';
import {
  BibleBook,
  ReadingProgressMap,
  ReadingRound,
  Testament,
} from '../types';

interface BibleProgressPageProps {
  books?: BibleBook[];
  activeRound: ReadingRound | null;
  rounds: ReadingRound[];
  progress: ReadingProgressMap;
  onToggleChapter: (bookId: string, chapter: number) => void;
  onSetBookChapters: (bookId: string, totalChapters: number, markAll: boolean) => void;
  onCompleteRound: (options: { notes?: string; force?: boolean }) => Promise<void>;
  onUpdateRound: (
    roundId: string,
    patch: { startedAt?: string; notes?: string }
  ) => Promise<void>;
  onExportJson: () => void;
}

type TestamentFilter = 'all' | Testament;
type CompletionFilter = 'all' | 'in-progress' | 'completed' | 'unread';

function formatRoundDate(isoDate?: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const BibleProgressPage: React.FC<BibleProgressPageProps> = ({
  books,
  activeRound,
  rounds,
  progress,
  onToggleChapter,
  onSetBookChapters,
  onCompleteRound,
  onUpdateRound,
  onExportJson,
}) => {
  const catalog = books && books.length > 0 ? books : BIBLE_BOOKS;
  const totalCatalogChapters = useMemo(
    () => catalog.reduce((sum, b) => sum + b.chapters, 0) || TOTAL_BIBLE_CHAPTERS,
    [catalog]
  );

  const [testamentFilter, setTestamentFilter] = useState<TestamentFilter>('all');
  const [statusFilter, setStatusFilter] = useState<CompletionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeBook, setActiveBook] = useState<BibleBook | null>(null);

  const [isRoundModalOpen, setIsRoundModalOpen] = useState(false);
  const [roundNotes, setRoundNotes] = useState('');
  const [roundError, setRoundError] = useState('');
  const [isSubmittingRound, setIsSubmittingRound] = useState(false);

  const [isEditingRound, setIsEditingRound] = useState(false);
  const [editStartDate, setEditStartDate] = useState('');
  const [editRoundNotes, setEditRoundNotes] = useState('');

  const completedRounds = useMemo(
    () => rounds.filter((r) => !r.isActive),
    [rounds]
  );

  const stats = useMemo(() => {
    let totalRead = 0;
    let otRead = 0;
    let ntRead = 0;
    let otTotal = 0;
    let ntTotal = 0;
    let booksCompleted = 0;

    catalog.forEach((book) => {
      const readCount = (progress[book.id] || []).length;
      totalRead += readCount;
      if (readCount >= book.chapters) booksCompleted += 1;
      if (book.testament === 'Hebrew-Aramaic') {
        otTotal += book.chapters;
        otRead += readCount;
      } else {
        ntTotal += book.chapters;
        ntRead += readCount;
      }
    });

    return {
      totalRead,
      totalChapters: totalCatalogChapters,
      overallPercent: Math.round((totalRead / totalCatalogChapters) * 100),
      otRead,
      otTotal,
      otPercent: otTotal ? Math.round((otRead / otTotal) * 100) : 0,
      ntRead,
      ntTotal,
      ntPercent: ntTotal ? Math.round((ntRead / ntTotal) * 100) : 0,
      booksCompleted,
    };
  }, [catalog, progress, totalCatalogChapters]);

  const isRoundComplete = stats.totalRead >= stats.totalChapters;

  const filteredBooks = useMemo(() => {
    return catalog.filter((book) => {
      if (testamentFilter !== 'all' && book.testament !== testamentFilter) return false;
      const readCount = (progress[book.id] || []).length;
      if (statusFilter === 'completed' && readCount < book.chapters) return false;
      if (statusFilter === 'in-progress' && (readCount === 0 || readCount >= book.chapters))
        return false;
      if (statusFilter === 'unread' && readCount > 0) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !book.name.toLowerCase().includes(q) &&
          !book.category.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [catalog, testamentFilter, statusFilter, searchQuery, progress]);

  const activeBookReadChapters = activeBook ? progress[activeBook.id] || [] : [];

  const handleMarkNextChapter = (book: BibleBook) => {
    const read = new Set(progress[book.id] || []);
    for (let ch = 1; ch <= book.chapters; ch++) {
      if (!read.has(ch)) {
        onToggleChapter(book.id, ch);
        return;
      }
    }
  };

  const openRoundModal = () => {
    setRoundNotes(activeRound?.notes || '');
    setRoundError('');
    setIsRoundModalOpen(true);
  };

  const handleConfirmNextRound = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoundError('');
    setIsSubmittingRound(true);
    try {
      await onCompleteRound({
        notes: roundNotes,
        force: !isRoundComplete,
      });
      setIsRoundModalOpen(false);
      setRoundNotes('');
    } catch (err) {
      setRoundError(
        err instanceof Error ? err.message : 'Unable to start the next reading round.'
      );
    } finally {
      setIsSubmittingRound(false);
    }
  };

  const openEditRound = () => {
    if (!activeRound) return;
    setEditStartDate(activeRound.startedAt);
    setEditRoundNotes(activeRound.notes || '');
    setIsEditingRound(true);
  };

  const handleSaveRoundMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRound) return;
    try {
      await onUpdateRound(activeRound.id, {
        startedAt: editStartDate,
        notes: editRoundNotes,
      });
      setIsEditingRound(false);
    } catch (err) {
      setRoundError(
        err instanceof Error ? err.message : 'Failed to update reading round.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            66-Book Bible Reading Progress
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Tap any book to toggle chapters. Each completed read-through is saved permanently as a reading round.
          </p>
        </div>

        {activeRound && (
          <button
            type="button"
            onClick={openRoundModal}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              isRoundComplete
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {isRoundComplete ? (
              <Award className="w-4 h-4" />
            ) : (
              <RotateCcw className="w-4 h-4" />
            )}
            <span>
              {isRoundComplete
                ? `Finish Round ${activeRound.roundNumber} & Start Round ${activeRound.roundNumber + 1}`
                : `Start Round ${activeRound.roundNumber + 1}`}
            </span>
          </button>
        )}
      </div>

      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-indigo-700 dark:text-indigo-400">
              <span>Round {activeRound?.roundNumber ?? 1}</span>
              {activeRound && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <Calendar className="w-3.5 h-3.5" />
                    Started {formatRoundDate(activeRound.startedAt)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                    Day {activeRound.durationDays}
                  </span>
                </>
              )}
            </div>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="font-mono-tabular text-3xl font-semibold text-slate-900 dark:text-slate-100">
                {stats.overallPercent}%
              </span>
              <span className="font-mono-tabular text-sm text-slate-500 dark:text-slate-400">
                {stats.totalRead} / {stats.totalChapters} chapters · {stats.booksCompleted} / {catalog.length} books
              </span>
            </div>
            {activeRound?.notes && !isEditingRound && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                {activeRound.notes}
              </p>
            )}
          </div>

          {activeRound && !isEditingRound && (
            <button
              type="button"
              onClick={openEditRound}
              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Round Info</span>
            </button>
          )}
        </div>

        {isEditingRound && activeRound && (
          <form
            onSubmit={handleSaveRoundMeta}
            className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Start date
              </label>
              <input
                type="date"
                value={editStartDate}
                onChange={(e) => setEditStartDate(e.target.value)}
                required
                className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Round note / goal
              </label>
              <input
                type="text"
                value={editRoundNotes}
                onChange={(e) => setEditRoundNotes(e.target.value)}
                placeholder="e.g. Reading chronologically this year"
                className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-3 flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setIsEditingRound(false)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-medium"
              >
                Save
              </button>
            </div>
          </form>
        )}

        <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isRoundComplete
                ? 'bg-emerald-600 dark:bg-emerald-500'
                : 'bg-indigo-700 dark:bg-indigo-500'
            }`}
            style={{ width: `${stats.overallPercent}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Hebrew-Aramaic Scriptures (39 books)
              </span>
              <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                {stats.otRead}/{stats.otTotal} ({stats.otPercent}%)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-slate-700 dark:bg-slate-300 rounded-full transition-all duration-300"
                style={{ width: `${stats.otPercent}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Christian Greek Scriptures (27 books)
              </span>
              <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                {stats.ntRead}/{stats.ntTotal} ({stats.ntPercent}%)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-indigo-600 dark:bg-indigo-400 rounded-full transition-all duration-300"
                style={{ width: `${stats.ntPercent}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {completedRounds.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Completed Rounds History ({completedRounds.length})</span>
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {completedRounds.map((round) => {
              const finishedAll = round.chaptersCompleted >= round.totalChapters;
              return (
                <div
                  key={round.id}
                  className="py-3 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <span>Round {round.roundNumber}</span>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                          finishedAll
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {finishedAll ? 'Complete Bible' : 'Archived early'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatRoundDate(round.startedAt)} → {formatRoundDate(round.completedAt)} ·{' '}
                      <span className="font-mono-tabular">{round.durationDays} days</span>
                    </p>
                    {round.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 pt-0.5">
                        {round.notes}
                      </p>
                    )}
                  </div>

                  <div className="font-mono-tabular text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
                    {round.chaptersCompleted} / {round.totalChapters} chapters
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto max-w-full">
            {(
              [
                { id: 'all', label: `All ${catalog.length}` },
                { id: 'Hebrew-Aramaic', label: 'Hebrew-Aramaic' },
                { id: 'Christian Greek', label: 'Christian Greek' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTestamentFilter(t.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  testamentFilter === t.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto max-w-full">
            {(
              [
                { id: 'all', label: 'Any Status' },
                { id: 'in-progress', label: 'In Progress' },
                { id: 'completed', label: 'Done' },
                { id: 'unread', label: 'Unread' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatusFilter(s.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === s.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Find a Bible book..."
            className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
        </div>
      </div>

      {filteredBooks.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No Bible books match the current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredBooks.map((book) => {
            const readCount = (progress[book.id] || []).length;
            const pct = Math.round((readCount / book.chapters) * 100);
            const isComplete = readCount >= book.chapters;

            return (
              <button
                key={book.id}
                type="button"
                onClick={() => setActiveBook(book)}
                className="text-left p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors flex flex-col justify-between gap-3 min-h-[96px]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {book.order}. {book.category}
                    </div>
                    <div className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5 flex items-center gap-1.5">
                      <span>{book.name}</span>
                      {isComplete && (
                        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                    </div>
                  </div>
                  <div className="font-mono-tabular text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
                    {readCount}/{book.chapters}
                  </div>
                </div>

                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isComplete
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-indigo-600 dark:bg-indigo-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Synced securely with your Django backend. Every completed round is archived permanently.
        </p>
        <button
          type="button"
          onClick={onExportJson}
          className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export JSON Backup</span>
        </button>
      </div>

      {isRoundModalOpen && activeRound && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="round-modal-title"
        >
          <form
            onSubmit={handleConfirmNextRound}
            className="w-full md:max-w-lg bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="round-modal-title"
                  className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100"
                >
                  {isRoundComplete
                    ? `Archive Round ${activeRound.roundNumber} & Begin Round ${activeRound.roundNumber + 1}`
                    : `Start Round ${activeRound.roundNumber + 1} Early?`}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isRoundComplete
                    ? `All ${stats.totalChapters} chapters of Round ${activeRound.roundNumber} will be saved in your permanent history, and every checkbox will reset cleanly for Round ${activeRound.roundNumber + 1}.`
                    : `You have read ${stats.totalRead} of ${stats.totalChapters} chapters in Round ${activeRound.roundNumber}. Your current progress will be archived as Round ${activeRound.roundNumber}, and all boxes will reset for Round ${activeRound.roundNumber + 1}.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRoundModalOpen(false)}
                aria-label="Close modal"
                className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {roundError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                {roundError}
              </div>
            )}

            <div>
              <label
                htmlFor="round-notes"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Reflection note for Round {activeRound.roundNumber} (optional)
              </label>
              <textarea
                id="round-notes"
                rows={3}
                value={roundNotes}
                onChange={(e) => setRoundNotes(e.target.value)}
                placeholder="What stood out most during this read-through?"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsRoundModalOpen(false)}
                disabled={isSubmittingRound}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingRound}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-white disabled:opacity-60 ${
                  isRoundComplete
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-indigo-700 hover:bg-indigo-800'
                }`}
              >
                {isSubmittingRound
                  ? 'Saving...'
                  : `Save & Start Round ${activeRound.roundNumber + 1}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeBook && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-drawer-title"
        >
          <div className="w-full md:max-w-xl bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl max-h-[88vh] flex flex-col">
            <div className="md:hidden pt-3 pb-1 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="book-drawer-title"
                  className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100"
                >
                  {activeBook.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                  {activeBookReadChapters.length} of {activeBook.chapters} chapters read ·{' '}
                  {activeBook.testament}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveBook(null)}
                aria-label="Close chapter tracker"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
              {activeBookReadChapters.length < activeBook.chapters && (
                <button
                  type="button"
                  onClick={() => handleMarkNextChapter(activeBook)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-medium whitespace-nowrap"
                >
                  Mark Next Chapter
                </button>
              )}
              <button
                type="button"
                onClick={() => onSetBookChapters(activeBook.id, activeBook.chapters, true)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Mark All Read
              </button>
              {activeBookReadChapters.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSetBookChapters(activeBook.id, activeBook.chapters, false)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Clear Book
                </button>
              )}
            </div>

            <div className="p-5 overflow-y-auto pb-safe">
              <div className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-8 gap-2">
                {Array.from({ length: activeBook.chapters }, (_, i) => i + 1).map((ch) => {
                  const isRead = activeBookReadChapters.includes(ch);
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => onToggleChapter(activeBook.id, ch)}
                      aria-pressed={isRead}
                      className={`min-h-[44px] rounded-xl font-mono-tabular text-sm font-medium transition-colors flex items-center justify-center ${
                        isRead
                          ? 'bg-indigo-700 text-white dark:bg-indigo-600'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      {ch}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
