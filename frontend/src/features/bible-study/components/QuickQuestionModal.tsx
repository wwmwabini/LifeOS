import React, { useState } from 'react';
import { X } from 'lucide-react';
import { BIBLE_BOOKS } from '../data/bibleBooks';
import { StudyQuestion } from '../types';
import { parsePassageToBookAndChapters } from '../utils/studyHelpers';

interface QuickQuestionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (
    input: Omit<StudyQuestion, 'id' | 'createdAt' | 'status' | 'answerNotes' | 'sourceNotes'>
  ) => void;
  defaultReference?: string;
}

export const QuickQuestionModal: React.FC<QuickQuestionModalProps> = ({
  isOpen,
  onClose,
  onAdd,
  defaultReference = '',
}) => {
  const [question, setQuestion] = useState('');
  const [reference, setReference] = useState(defaultReference);
  const [topic, setTopic] = useState('');
  const [selectedBookId, setSelectedBookId] = useState<string>('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    const parsed = parsePassageToBookAndChapters(reference);
    onAdd({
      question: question.trim(),
      reference: reference.trim(),
      bookId: selectedBookId || parsed.bookId,
      topic: topic.trim() || 'Personal Research',
    });
    setQuestion('');
    setReference('');
    setTopic('');
    setSelectedBookId('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-question-title"
    >
      <div className="w-full md:max-w-lg bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl max-h-[90vh] flex flex-col">
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="quick-question-title"
            className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            Jot Study Question
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close question capture"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label
              htmlFor="qq-text"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              What do you need to find an answer for?
            </label>
            <textarea
              id="qq-text"
              autoFocus
              rows={3}
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., Why did Isaiah use this illustration in chapter 40?"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="qq-ref"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Scripture reference
              </label>
              <input
                id="qq-ref"
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g., Psalm 24:3-4"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
              />
            </div>

            <div>
              <label
                htmlFor="qq-book"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Bible book (optional)
              </label>
              <select
                id="qq-book"
                value={selectedBookId}
                onChange={(e) => setSelectedBookId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
              >
                <option value="">Auto-detect from reference</option>
                {BIBLE_BOOKS.map((book) => (
                  <option key={book.id} value={book.id}>
                    {book.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="qq-topic"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Topic or theme
            </label>
            <input
              id="qq-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Prophecy, Worship, Daily Living"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
            />
          </div>

          <div className="pt-2 pb-safe flex items-center justify-end gap-3">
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
              Save Question
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
