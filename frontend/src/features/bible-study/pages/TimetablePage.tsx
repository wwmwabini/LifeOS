import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { BIBLE_BOOKS } from '../data/bibleBooks';
import { getTodayISO } from '../data/seedData';
import { TimetableEntry } from '../types';
import { formatStudyDate, parsePassageToBookAndChapters } from '../utils/studyHelpers';

interface TimetablePageProps {
  timetable: TimetableEntry[];
  onAddEntry: (entry: Omit<TimetableEntry, 'id'>) => void;
  onUpdateEntry: (id: string, patch: Partial<TimetableEntry>) => void;
  onDeleteEntry: (id: string) => void;
  onAddPrepQuestion: (timetableId: string, questionText: string) => void;
  onRemovePrepQuestion: (timetableId: string, prepQuestionId: string) => void;
  onStartStudyFromTimetable: (entry: TimetableEntry) => void;
}

type TimetableFilter = 'upcoming' | 'completed' | 'all';

export const TimetablePage: React.FC<TimetablePageProps> = ({
  timetable,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onAddPrepQuestion,
  onRemovePrepQuestion,
  onStartStudyFromTimetable,
}) => {
  const [filter, setFilter] = useState<TimetableFilter>('upcoming');
  const [expandedId, setExpandedId] = useState<string | null>(
    timetable.find((t) => !t.completed)?.id || null
  );
  const [isAddingSlot, setIsAddingSlot] = useState(false);

  const [newDate, setNewDate] = useState(getTodayISO());
  const [newPassage, setNewPassage] = useState('');
  const [newBookId, setNewBookId] = useState('');
  const [newTopic, setNewTopic] = useState('');
  const [newPrepNotes, setNewPrepNotes] = useState('');
  const [draftQuestions, setDraftQuestions] = useState<Record<string, string>>({});

  const filtered = timetable.filter((item) => {
    if (filter === 'upcoming') return !item.completed;
    if (filter === 'completed') return item.completed;
    return true;
  });

  const handleCreateSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassage.trim()) return;

    const parsed = parsePassageToBookAndChapters(newPassage);
    onAddEntry({
      scheduledDate: newDate,
      passage: newPassage.trim(),
      bookId: newBookId || parsed.bookId,
      chaptersPlanned: parsed.chapters,
      topicTitle: newTopic.trim() || `${newPassage.trim()} Study`,
      prepNotes: newPrepNotes.trim(),
      prepQuestions: [],
      completed: false,
    });
    setNewPassage('');
    setNewBookId('');
    setNewTopic('');
    setNewPrepNotes('');
    setIsAddingSlot(false);
  };

  const handleAddInlineQuestion = (entryId: string) => {
    const qText = draftQuestions[entryId] || '';
    if (!qText.trim()) return;
    onAddPrepQuestion(entryId, qText);
    setDraftQuestions((prev) => ({ ...prev, [entryId]: '' }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Reading Timetable & Advance Prep
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Plan upcoming readings and prepare guiding questions ahead of time to seek answers while reading.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddingSlot((prev) => !prev)}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <CalendarPlus className="w-4 h-4" />
          <span>{isAddingSlot ? 'Close Form' : 'Add Reading Slot'}</span>
        </button>
      </div>

      {isAddingSlot && (
        <form
          onSubmit={handleCreateSlot}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Schedule Upcoming Passage
            </h2>
            <button
              type="button"
              onClick={() => setIsAddingSlot(false)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label
                htmlFor="tt-date"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Scheduled date
              </label>
              <input
                id="tt-date"
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label
                htmlFor="tt-passage"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Passage (e.g., Isaiah 40–42)
              </label>
              <input
                id="tt-passage"
                type="text"
                required
                value={newPassage}
                onChange={(e) => setNewPassage(e.target.value)}
                placeholder="e.g., Proverbs 3–4"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label
                htmlFor="tt-book"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Book (auto-detected if blank)
              </label>
              <select
                id="tt-book"
                value={newBookId}
                onChange={(e) => setNewBookId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="">Auto-detect</option>
                {BIBLE_BOOKS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="tt-topic"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Study topic / theme
              </label>
              <input
                id="tt-topic"
                type="text"
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                placeholder="e.g., Wisdom & Trusting Jehovah"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label
                htmlFor="tt-notes"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Advance prep focus
              </label>
              <input
                id="tt-notes"
                type="text"
                value={newPrepNotes}
                onChange={(e) => setNewPrepNotes(e.target.value)}
                placeholder="Key verses, context, or background to inspect"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddingSlot(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-medium"
            >
              Add to Timetable
            </button>
          </div>
        </form>
      )}

      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
        {(
          [
            { id: 'upcoming', label: `Upcoming (${timetable.filter((t) => !t.completed).length})` },
            { id: 'completed', label: `Completed (${timetable.filter((t) => t.completed).length})` },
            { id: 'all', label: `All (${timetable.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              filter === tab.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
            No readings in this view
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Schedule a reading slot above to prepare topics and questions ahead of time.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => {
            const isExpanded = expandedId === entry.id;
            const draftQ = draftQuestions[entry.id] || '';

            return (
              <div
                key={entry.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                    className="flex-1 min-w-0 text-left space-y-1"
                  >
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-indigo-700 dark:text-indigo-400">
                        {formatStudyDate(entry.scheduledDate)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {entry.prepQuestions.length} prep{' '}
                        {entry.prepQuestions.length === 1 ? 'question' : 'questions'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.completed ? 'Completed' : 'Scheduled'}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {entry.completed && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {entry.passage}
                      </h3>
                    </div>

                    <div className="text-sm text-slate-600 dark:text-slate-300 truncate">
                      {entry.topicTitle}
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    {!entry.completed && (
                      <button
                        type="button"
                        onClick={() => onStartStudyFromTimetable(entry)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <span>Start Study</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                      aria-label={isExpanded ? 'Hide topic prep' : 'Prepare topic and questions'}
                      className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>{isExpanded ? 'Hide Prep' : 'Prep Topic'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-5 bg-slate-50/50 dark:bg-slate-950/30">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                          Topic / theme for this passage
                        </label>
                        <input
                          type="text"
                          value={entry.topicTitle}
                          onChange={(e) =>
                            onUpdateEntry(entry.id, { topicTitle: e.target.value })
                          }
                          className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                          Prep focus & background notes
                        </label>
                        <input
                          type="text"
                          value={entry.prepNotes}
                          onChange={(e) =>
                            onUpdateEntry(entry.id, { prepNotes: e.target.value })
                          }
                          placeholder="Context, cross-references, or goals for this reading..."
                          className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          Guiding Questions to Seek Answers To While Reading
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          These automatically appear in your study sheet when you start this passage.
                        </p>
                      </div>

                      {entry.prepQuestions.length > 0 && (
                        <ul className="space-y-2">
                          {entry.prepQuestions.map((pq, idx) => (
                            <li
                              key={pq.id}
                              className="flex items-start justify-between gap-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5"
                            >
                              <div className="text-sm text-slate-800 dark:text-slate-200 flex items-baseline gap-2">
                                <span className="font-mono-tabular text-xs text-slate-400 shrink-0">
                                  {idx + 1}.
                                </span>
                                <span>{pq.question}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => onRemovePrepQuestion(entry.id, pq.id)}
                                aria-label="Remove prepared question"
                                className="min-h-[36px] min-w-[36px] -my-1 -mr-1 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={draftQ}
                          onChange={(e) =>
                            setDraftQuestions((prev) => ({
                              ...prev,
                              [entry.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddInlineQuestion(entry.id);
                            }
                          }}
                          placeholder="Add a guiding question for this passage..."
                          className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddInlineQuestion(entry.id)}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add Question</span>
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 dark:border-slate-800">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer min-h-[40px]">
                        <input
                          type="checkbox"
                          checked={entry.completed}
                          onChange={(e) =>
                            onUpdateEntry(entry.id, { completed: e.target.checked })
                          }
                          className="w-4 h-4 rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
                        />
                        <span>Mark reading slot completed</span>
                      </label>

                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove Slot</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
