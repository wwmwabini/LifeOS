import React, { useState } from 'react';
import { ChevronRight, HelpCircle, Plus, Search } from 'lucide-react';
import { ViewLayoutMode } from '../../../types';
import { ReasoningReaderModal } from '../components/ReasoningReaderModal';
import { ViewModeToggle } from '../components/ViewModeToggle';
import { QuestionStatus, StudyQuestion, StudySession } from '../types';
import { parsePassageToBookAndChapters } from '../utils/studyHelpers';

interface QuestionsPageProps {
  questions: StudyQuestion[];
  studies: StudySession[];
  onAddQuestion: (
    input: Omit<StudyQuestion, 'id' | 'createdAt' | 'status' | 'answerNotes' | 'sourceNotes'>
  ) => void;
  onUpdateQuestion: (id: string, patch: Partial<StudyQuestion>) => void;
  onDeleteQuestion: (id: string) => void;
}

type QuestionFilter = 'all' | QuestionStatus;

const STATUS_LABELS: Record<QuestionStatus, string> = {
  open: 'Needs Answer',
  researching: 'Researching',
  answered: 'Answered',
};

export const QuestionsPage: React.FC<QuestionsPageProps> = ({
  questions,
  studies,
  onAddQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
}) => {
  const [filter, setFilter] = useState<QuestionFilter>('all');
  const [viewMode, setViewMode] = useState<ViewLayoutMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);

  const [quickText, setQuickText] = useState('');
  const [quickRef, setQuickRef] = useState('');
  const [quickTopic, setQuickTopic] = useState('');
  const [linkedStudyId, setLinkedStudyId] = useState('');
  const [studyFilter, setStudyFilter] = useState('all');
  const [groupByStudy, setGroupByStudy] = useState(false);

  const handleQuickCapture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickText.trim()) return;
    const parsed = parsePassageToBookAndChapters(quickRef);
    onAddQuestion({
      question: quickText.trim(),
      reference: quickRef.trim(),
      bookId: parsed.bookId,
      topic: quickTopic.trim() || 'Personal Research',
      linkedStudyId: linkedStudyId || undefined,
    });
    setQuickText('');
    setQuickRef('');
    setQuickTopic('');
    setLinkedStudyId('');
    if (filter === 'answered') {
      setFilter('open');
    }
  };

  const counts = {
    open: questions.filter((q) => q.status === 'open').length,
    researching: questions.filter((q) => q.status === 'researching').length,
    answered: questions.filter((q) => q.status === 'answered').length,
    all: questions.length,
  };

  // Older questions often stored their study title in `topic` before the
  // explicit linked-study field existed. Keep those questions grouped too.
  const getStudyId = (question: StudyQuestion) => {
    if (question.linkedStudyId) return question.linkedStudyId;
    const topic = question.topic.trim().toLocaleLowerCase();
    if (!topic) return undefined;
    return studies.find((study) => {
      const passage = study.passage.trim().toLocaleLowerCase();
      const remainder = topic.slice(passage.length);
      return topic === passage || (topic.startsWith(passage) && /^[\s:·-]/.test(remainder));
    })?.id;
  };

  const filtered = questions.filter((q) => {
    if (filter !== 'all' && q.status !== filter) return false;
    const studyId = getStudyId(q);
    if (studyFilter === 'unlinked' && studyId) return false;
    if (studyFilter !== 'all' && studyFilter !== 'unlinked' && studyId !== studyFilter) return false;
    if (!searchQuery.trim()) return true;
    const s = searchQuery.toLowerCase();
    return (
      q.question.toLowerCase().includes(s) ||
      q.reference.toLowerCase().includes(s) ||
      q.topic.toLowerCase().includes(s) ||
      q.answerNotes.toLowerCase().includes(s)
    );
  });

  const activeQuestion = activeQuestionId
    ? questions.find((q) => q.id === activeQuestionId) || null
    : null;

  const studyGroups = [
    ...studies.map((study) => ({
      id: study.id,
      label: `${study.passage} · ${study.date}`,
      questions: filtered.filter((q) => getStudyId(q) === study.id),
    })).filter((group) => group.questions.length > 0),
    { id: 'unlinked', label: 'No linked study', questions: filtered.filter((q) => !getStudyId(q)) },
  ].filter((group) => group.questions.length > 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
          Research Questions & Answers
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Log questions while reading on the go, and click any open or old answered question to read its full reasoning.
        </p>
      </div>

      <form
        onSubmit={handleQuickCapture}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3"
      >
        <label
          htmlFor="quick-q-input"
          className="block text-xs font-medium text-slate-600 dark:text-slate-300"
        >
          Jot a new question to investigate
        </label>
        <textarea
          id="quick-q-input"
          rows={2}
          required
          value={quickText}
          onChange={(e) => setQuickText(e.target.value)}
          placeholder="What verse, word, or historical detail do you want to look up later?"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <select value={linkedStudyId} onChange={(e) => setLinkedStudyId(e.target.value)} aria-label="Link question to study" className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"><option value="">No linked study</option>{studies.map((study) => <option key={study.id} value={study.id}>{study.passage} · {study.date}</option>)}</select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={quickRef}
            onChange={(e) => setQuickRef(e.target.value)}
            placeholder="Scripture ref (e.g., Rom 8:28)"
            className="sm:col-span-5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
          <input
            type="text"
            value={quickTopic}
            onChange={(e) => setQuickTopic(e.target.value)}
            placeholder="Topic (optional)"
            className="sm:col-span-4 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
          <button
            type="submit"
            className="sm:col-span-3 min-h-[44px] px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Question</span>
          </button>
        </div>
      </form>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto max-w-full">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'open', label: `Needs Answer (${counts.open})` },
              { id: 'researching', label: `Researching (${counts.researching})` },
              { id: 'answered', label: `Old Answered (${counts.answered})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <select value={studyFilter} onChange={(e) => setStudyFilter(e.target.value)} aria-label="Filter questions by linked study" className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"><option value="all">All study links</option><option value="unlinked">No linked study</option>{studies.map((study) => <option key={study.id} value={study.id}>{study.passage}</option>)}</select>
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search questions & answers..."
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          <button type="button" aria-pressed={groupByStudy} onClick={() => setGroupByStudy((value) => !value)} className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium ${groupByStudy ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300' : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'}`}>Group by study</button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
          <HelpCircle className="w-7 h-7 text-slate-400 mx-auto" />
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
            No questions match this filter
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Use the quick-capture box above whenever a question comes up during reading.
          </p>
        </div>
      ) : groupByStudy ? (
        <div className="space-y-4">
          {studyGroups.map((group) => (
            <section key={group.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <h2 className="border-b border-slate-100 px-4 py-3 font-display text-base font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">{group.label}<span className="ml-2 text-xs font-normal text-slate-500">{group.questions.length}</span></h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {group.questions.map((q) => <button key={q.id} type="button" onClick={() => setActiveQuestionId(q.id)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"><span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">{q.question}</span><span className="mt-1 block text-xs text-slate-500">{STATUS_LABELS[q.status]}{q.reference ? ` · ${q.reference}` : ''}</span></span><ChevronRight className="h-4 w-4 shrink-0 text-indigo-600" /></button>)}
              </div>
            </section>
          ))}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setActiveQuestionId(q.id)}
              className="text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className={`font-medium ${
                      q.status === 'answered'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : q.status === 'researching'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-indigo-700 dark:text-indigo-400'
                    }`}
                  >
                    {STATUS_LABELS[q.status]}
                  </span>
                  {q.reference && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{q.reference}</span>
                    </>
                  )}
                </div>

                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-3">
                  {q.question}
                </h3>

                <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {q.answerNotes || 'Tap to record research findings and scriptural reasoning.'}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-medium text-indigo-700 dark:text-indigo-400">
                <span>{q.status === 'answered' ? 'Read Reasoning' : 'Open & Answer'}</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {filtered.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setActiveQuestionId(q.id)}
              className="w-full text-left px-4 sm:px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex items-center justify-between gap-4 min-h-[68px]"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className={`font-medium ${
                      q.status === 'answered'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : q.status === 'researching'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-indigo-700 dark:text-indigo-400'
                    }`}
                  >
                    {STATUS_LABELS[q.status]}
                  </span>
                  {q.reference && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{q.reference}</span>
                    </>
                  )}
                  {q.topic && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{q.topic}</span>
                    </>
                  )}
                </div>
                <div className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {q.question}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {q.answerNotes || 'No answer recorded yet.'}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 text-xs font-medium text-indigo-700 dark:text-indigo-400">
                <span className="hidden sm:inline">
                  {q.status === 'answered' ? 'Read Reasoning' : 'Open'}
                </span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      )}

      <ReasoningReaderModal
        payload={activeQuestion ? { type: 'question', item: activeQuestion } : null}
        onClose={() => setActiveQuestionId(null)}
        onUpdateQuestion={onUpdateQuestion}
        onDeleteQuestion={onDeleteQuestion}
      />
    </div>
  );
};
