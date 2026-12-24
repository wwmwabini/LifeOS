import React, { useEffect, useState } from 'react';
import { Check, HelpCircle, Plus, X } from 'lucide-react';
import { BIBLE_BOOKS, getBookById } from '../data/bibleBooks';
import { getTodayISO } from '../data/seedData';
import {
  CORE_REFLECTION_PROMPTS,
  CoreReflections,
  PreStudyQuestionAnswer,
  StudySession,
  TimetableEntry,
} from '../types';
import { parsePassageToBookAndChapters } from '../utils/studyHelpers';

interface StudyComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    input: Omit<StudySession, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => void;
  onQuickAddQuestion: (questionText: string, reference: string, bookId?: string) => void;
  editingStudy?: StudySession | null;
  fromTimetable?: TimetableEntry | null;
}

const EMPTY_REFLECTIONS: CoreReflections = {
  aboutJehovah: '',
  bibleMessage: '',
  personalApplication: '',
  helpingOthers: '',
};

export const StudyComposerModal: React.FC<StudyComposerModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onQuickAddQuestion,
  editingStudy,
  fromTimetable,
}) => {
  const [date, setDate] = useState(getTodayISO());
  const [passage, setPassage] = useState('');
  const [bookId, setBookId] = useState<string>('');
  const [chaptersText, setChaptersText] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<string>('25');
  const [reflections, setReflections] = useState<CoreReflections>(EMPTY_REFLECTIONS);
  const [preStudyResponses, setPreStudyResponses] = useState<PreStudyQuestionAnswer[]>([]);
  const [notes, setNotes] = useState('');
  const [inlineNewQuestion, setInlineNewQuestion] = useState('');
  const [questionSavedFeedback, setQuestionSavedFeedback] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (editingStudy) {
      setDate(editingStudy.date);
      setPassage(editingStudy.passage);
      setBookId(editingStudy.bookId || '');
      setChaptersText(
        editingStudy.chaptersCovered && editingStudy.chaptersCovered.length > 0
          ? editingStudy.chaptersCovered.join(', ')
          : ''
      );
      setDurationMinutes(editingStudy.durationMinutes ? String(editingStudy.durationMinutes) : '25');
      setReflections(editingStudy.reflections);
      setPreStudyResponses(editingStudy.preStudyResponses || []);
      setNotes(editingStudy.notes || '');
    } else if (fromTimetable) {
      setDate(getTodayISO());
      setPassage(fromTimetable.passage);
      setBookId(fromTimetable.bookId || '');
      setChaptersText(
        fromTimetable.chaptersPlanned && fromTimetable.chaptersPlanned.length > 0
          ? fromTimetable.chaptersPlanned.join(', ')
          : ''
      );
      setDurationMinutes('30');
      setReflections(EMPTY_REFLECTIONS);
      setPreStudyResponses(
        fromTimetable.prepQuestions.map((pq) => ({
          id: pq.id,
          question: pq.question,
          answer: '',
        }))
      );
      setNotes(fromTimetable.prepNotes ? `Topic: ${fromTimetable.topicTitle}\n` : '');
    } else {
      setDate(getTodayISO());
      setPassage('');
      setBookId('');
      setChaptersText('');
      setDurationMinutes('25');
      setReflections(EMPTY_REFLECTIONS);
      setPreStudyResponses([]);
      setNotes('');
    }
    setInlineNewQuestion('');
    setQuestionSavedFeedback(false);
  }, [isOpen, editingStudy, fromTimetable]);

  if (!isOpen) return null;

  const handlePassageBlur = () => {
    if (!passage.trim()) return;
    const parsed = parsePassageToBookAndChapters(passage);
    if (parsed.bookId && !bookId) {
      setBookId(parsed.bookId);
    }
    if (parsed.chapters.length > 0 && !chaptersText.trim()) {
      setChaptersText(parsed.chapters.join(', '));
    }
  };

  const parseChaptersInput = (raw: string, selectedBookId?: string): number[] => {
    const book = getBookById(selectedBookId);
    const maxCh = book ? book.chapters : 150;
    const result = new Set<number>();
    raw.split(',').forEach((seg) => {
      const range = seg.trim().match(/^(\d+)\s*[-–—]\s*(\d+)$/);
      if (range) {
        const s = Math.max(1, parseInt(range[1], 10));
        const e = Math.min(maxCh, parseInt(range[2], 10));
        for (let i = s; i <= e; i++) result.add(i);
      } else {
        const num = parseInt(seg.trim(), 10);
        if (!Number.isNaN(num) && num >= 1 && num <= maxCh) {
          result.add(num);
        }
      }
    });
    return Array.from(result).sort((a, b) => a - b);
  };

  const answeredCount = CORE_REFLECTION_PROMPTS.filter(
    (p) => reflections[p.key].trim().length > 0
  ).length;

  const handleAddResearchQuestionInline = () => {
    if (!inlineNewQuestion.trim()) return;
    const parsed = parsePassageToBookAndChapters(passage);
    onQuickAddQuestion(inlineNewQuestion.trim(), passage.trim(), bookId || parsed.bookId);
    setInlineNewQuestion('');
    setQuestionSavedFeedback(true);
    setTimeout(() => setQuestionSavedFeedback(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passage.trim()) return;

    const parsed = parsePassageToBookAndChapters(passage);
    const finalBookId = bookId || parsed.bookId;
    const finalChapters = chaptersText.trim()
      ? parseChaptersInput(chaptersText, finalBookId)
      : parsed.chapters;

    onSave({
      id: editingStudy?.id,
      date,
      passage: passage.trim(),
      bookId: finalBookId,
      chaptersCovered: finalChapters,
      durationMinutes: parseInt(durationMinutes, 10) || undefined,
      timetableId: editingStudy?.timetableId || fromTimetable?.id,
      reflections,
      preStudyResponses,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-composer-title"
    >
      <div className="w-full md:max-w-3xl bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl h-[92vh] md:h-auto md:max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h2
              id="study-composer-title"
              className="font-display text-base md:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate"
            >
              {editingStudy ? 'Edit Study Reflection' : 'Log Bible Study'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {answeredCount} of 4 core reflections filled
              {fromTimetable ? ` · From timetable: ${fromTimetable.topicTitle}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close study editor"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-5">
              <label
                htmlFor="sc-passage"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Passage read
              </label>
              <input
                id="sc-passage"
                type="text"
                required
                value={passage}
                onChange={(e) => setPassage(e.target.value)}
                onBlur={handlePassageBlur}
                placeholder="e.g., Psalms 23–25"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="sc-date"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Date
              </label>
              <input
                id="sc-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="sc-book"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Sync book progress
              </label>
              <select
                id="sc-book"
                value={bookId}
                onChange={(e) => setBookId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
              >
                <option value="">Select book (optional)</option>
                {BIBLE_BOOKS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-8">
              <label
                htmlFor="sc-chapters"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Chapters to mark read (e.g., 23-25 or 23, 24)
              </label>
              <input
                id="sc-chapters"
                type="text"
                value={chaptersText}
                onChange={(e) => setChaptersText(e.target.value)}
                placeholder="Auto-filled from passage or enter e.g. 23-25"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="sc-duration"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Study time (mins)
              </label>
              <input
                id="sc-duration"
                type="number"
                min={1}
                max={360}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
              />
            </div>
          </div>

          {preStudyResponses.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Prepared Questions for This Passage
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Questions you set in advance while preparing your timetable.
                </p>
              </div>
              <div className="space-y-4">
                {preStudyResponses.map((item, idx) => (
                  <div key={item.id} className="space-y-1.5">
                    <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                      {idx + 1}. {item.question}
                    </label>
                    <textarea
                      rows={2}
                      value={item.answer}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPreStudyResponses((prev) =>
                          prev.map((p) => (p.id === item.id ? { ...p, answer: val } : p))
                        );
                      }}
                      placeholder="Write what you discovered in the passage..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Four Daily Reflection Questions
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Anchor every study session by meditating on these four points.
              </p>
            </div>

            {CORE_REFLECTION_PROMPTS.map((prompt) => (
              <div key={prompt.key} className="space-y-1.5">
                <label
                  htmlFor={`refl-${prompt.key}`}
                  className="block text-sm md:text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug"
                >
                  <span className="font-mono-tabular text-xs text-indigo-700 dark:text-indigo-400 mr-2">
                    {prompt.number}.
                  </span>
                  {prompt.question}
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400">{prompt.hint}</p>
                <textarea
                  id={`refl-${prompt.key}`}
                  rows={3}
                  value={reflections[prompt.key]}
                  onChange={(e) =>
                    setReflections((prev) => ({
                      ...prev,
                      [prompt.key]: e.target.value,
                    }))
                  }
                  placeholder="Write your reflection..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
                />
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div>
              <label
                htmlFor="sc-notes"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Additional study notes & cross-references
              </label>
              <textarea
                id="sc-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Cross-references, historical context, or thoughts while traveling..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
              />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  New question raised while reading? Send straight to your Research Queue
                </span>
                {questionSavedFeedback && (
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Added
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={inlineNewQuestion}
                  onChange={(e) => setInlineNewQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddResearchQuestionInline();
                    }
                  }}
                  placeholder="Type question to research later..."
                  className="flex-1 min-h-[44px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
                />
                <button
                  type="button"
                  onClick={handleAddResearchQuestionInline}
                  className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
            </div>
          </div>

          <div className="pt-2 pb-safe flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-medium bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white transition-colors"
            >
              {editingStudy ? 'Update Study Log' : 'Save Study Log'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
