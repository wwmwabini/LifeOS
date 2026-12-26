import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Edit3,
  Plus,
  Search,
} from 'lucide-react';
import { ViewLayoutMode } from '../../../types';
import { ReasoningReaderModal } from '../components/ReasoningReaderModal';
import { ViewModeToggle } from '../components/ViewModeToggle';
import { TOTAL_BIBLE_CHAPTERS } from '../data/bibleBooks';
import {
  BibleStudySection,
  CORE_REFLECTION_PROMPTS,
  ReadingProgressMap,
  StudyQuestion,
  StudySession,
  StudyTopic,
  TimetableEntry,
} from '../types';
import { formatChaptersSummary, formatStudyDate } from '../utils/studyHelpers';

function linkedStudyIdFor(question: StudyQuestion, studies: StudySession[]): string | undefined {
  if (question.linkedStudyId) return question.linkedStudyId;
  const topic = question.topic.trim().toLocaleLowerCase();
  if (!topic) return undefined;
  return studies.find((study) => {
    const passage = study.passage.trim().toLocaleLowerCase();
    const remainder = topic.slice(passage.length);
    return topic === passage || (topic.startsWith(passage) && /^[\s:·-]/.test(remainder));
  })?.id;
}

interface BibleStudyPageProps {
  studies: StudySession[];
  timetable: TimetableEntry[];
  questions: StudyQuestion[];
  topics: StudyTopic[];
  progress: ReadingProgressMap;
  onStartNewStudy: () => void;
  onStartFromTimetable: (entry: TimetableEntry) => void;
  onEditStudy: (study: StudySession) => void;
  onDeleteStudy: (id: string) => void;
  onNavigateSection: (section: BibleStudySection) => void;
  onUpdateQuestion: (id: string, patch: Partial<StudyQuestion>) => void;
  onDeleteQuestion: (id: string) => void;
}

export const BibleStudyPage: React.FC<BibleStudyPageProps> = ({
  studies,
  timetable,
  questions,
  topics,
  progress,
  onStartNewStudy,
  onStartFromTimetable,
  onEditStudy,
  onDeleteStudy,
  onNavigateSection,
  onUpdateQuestion,
  onDeleteQuestion,
}) => {
  const [viewMode, setViewMode] = useState<ViewLayoutMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [readingStudy, setReadingStudy] = useState<StudySession | null>(null);
  const [readingQuestion, setReadingQuestion] = useState<StudyQuestion | null>(null);

  const nextUpcoming = timetable.find((t) => !t.completed);
  const openQuestions = questions.filter((q) => q.status !== 'answered');
  const activeTopics = topics.filter((t) => t.status === 'active');

  const totalChaptersRead = Object.values(progress).reduce(
    (sum, chapters) => sum + chapters.length,
    0
  );
  const overallPercent = Math.round((totalChaptersRead / TOTAL_BIBLE_CHAPTERS) * 100);

  const filteredStudies = studies.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      s.passage.toLowerCase().includes(q) ||
      s.notes.toLowerCase().includes(q) ||
      s.reflections.aboutJehovah.toLowerCase().includes(q) ||
      s.reflections.bibleMessage.toLowerCase().includes(q) ||
      s.reflections.personalApplication.toLowerCase().includes(q) ||
      s.reflections.helpingOthers.toLowerCase().includes(q)
    );
  });

  const liveReadingStudy = readingStudy
    ? studies.find((s) => s.id === readingStudy.id) || null
    : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Bible Study
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Read your scheduled passage, seek answers to prepared questions, and log your four reflections.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartNewStudy}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Log Study Session</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigateSection('progress')}
          className="text-left p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Bible Progress
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {totalChaptersRead}
            </span>
            <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              / {TOTAL_BIBLE_CHAPTERS} ch ({overallPercent}%)
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('topics')}
          className="text-left p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Study Topics
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {topics.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {activeTopics.length} active
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('questions')}
          className="text-left p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Open Questions
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {openQuestions.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">to research</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('timetable')}
          className="text-left p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Upcoming Readings
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {timetable.filter((t) => !t.completed).length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">scheduled</span>
          </div>
        </button>
      </div>

      {nextUpcoming ? (
        <section
          aria-labelledby="next-study-heading"
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-indigo-700 dark:text-indigo-400">
                Up Next · {formatStudyDate(nextUpcoming.scheduledDate)}
              </div>
              <h2
                id="next-study-heading"
                className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-100"
              >
                {nextUpcoming.passage}
              </h2>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {nextUpcoming.topicTitle}
              </p>
              {nextUpcoming.prepNotes && (
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
                  {nextUpcoming.prepNotes}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateSection('timetable')}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Prepare Topics
              </button>
              <button
                type="button"
                onClick={() => onStartFromTimetable(nextUpcoming)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Start Study & Reflect</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {nextUpcoming.prepQuestions.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Questions prepared in advance to seek answers for while reading
              </div>
              <ol className="space-y-2">
                {nextUpcoming.prepQuestions.map((pq, idx) => (
                  <li
                    key={pq.id}
                    className="text-sm text-slate-800 dark:text-slate-200 flex items-baseline gap-2.5"
                  >
                    <span className="font-mono-tabular text-xs text-slate-400 shrink-0">
                      {idx + 1}.
                    </span>
                    <span>{pq.question}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              All scheduled readings completed
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Add upcoming passages to your timetable or start an unscheduled study session.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('timetable')}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Open Timetable
          </button>
        </section>
      )}

      <section aria-labelledby="journal-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2
              id="journal-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Past & Recent Studies ({studies.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any study to read your full four-question reflections and notes.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search old studies..."
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
              />
            </div>
            <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          </div>
        </div>

        {filteredStudies.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
            <BookOpen className="w-7 h-7 text-slate-400 mx-auto" />
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {searchQuery ? 'No matching study logs found' : 'No study sessions logged yet'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {searchQuery
                ? 'Try a different book name or keyword.'
                : 'Log your first daily reading and fill in your four core reflection questions.'}
            </p>
            {!searchQuery && (
              <button
                type="button"
                onClick={onStartNewStudy}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-700 text-white text-sm font-medium inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Log First Study</span>
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredStudies.map((study) => {
              const filledReflections = CORE_REFLECTION_PROMPTS.filter(
                (p) => study.reflections[p.key].trim().length > 0
              ).length;

              return (
                <div
                  key={study.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors p-5 flex flex-col justify-between gap-4"
                >
                  <button
                    type="button"
                    onClick={() => setReadingStudy(study)}
                    className="text-left space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-indigo-700 dark:text-indigo-400">
                        {formatStudyDate(study.date)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{filledReflections}/4 reflections</span>
                      {study.durationMinutes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{study.durationMinutes} min</span>
                        </>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {study.passage}
                    </h3>

                    <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-3 leading-relaxed">
                      {study.reflections.aboutJehovah ||
                        study.reflections.personalApplication ||
                        study.notes ||
                        'Open to read reflections.'}
                    </p>
                  </button>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setReadingStudy(study)}
                      className="text-xs font-medium text-indigo-700 dark:text-indigo-400 inline-flex items-center gap-1.5 min-h-[36px]"
                    >
                      <span>Read Reflections</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditStudy(study)}
                      aria-label={`Edit ${study.passage}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {questions.filter((q) => linkedStudyIdFor(q, studies) === study.id).length > 0 && <div className="space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800"><div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Study questions</div>{questions.filter((q) => linkedStudyIdFor(q, studies) === study.id).map((q) => <button key={q.id} type="button" onClick={() => setReadingQuestion(q)} className="block w-full text-left text-xs text-indigo-700 hover:underline dark:text-indigo-400 line-clamp-2">{q.status === 'answered' ? '✓ ' : '• '}{q.question}</button>)}</div>}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {filteredStudies.map((study) => {
              const filledReflections = CORE_REFLECTION_PROMPTS.filter(
                (p) => study.reflections[p.key].trim().length > 0
              ).length;

              return (
                <div key={study.id} className="px-4 sm:px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setReadingStudy(study)}
                    className="flex-1 min-w-0 text-left space-y-1 min-h-[44px]"
                  >
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-indigo-700 dark:text-indigo-400">
                        {formatStudyDate(study.date)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{filledReflections}/4 reflections</span>
                      {study.chaptersCovered && study.chaptersCovered.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatChaptersSummary(study.chaptersCovered)}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {study.passage}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {study.reflections.aboutJehovah || study.notes}
                    </p>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditStudy(study)}
                      aria-label={`Edit ${study.passage}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setReadingStudy(study)}
                      aria-label={`Read ${study.passage} reflections`}
                      className="min-h-[44px] px-2.5 flex items-center justify-center rounded-xl text-indigo-700 dark:text-indigo-400 text-xs font-medium gap-1"
                    >
                      <span className="hidden sm:inline">Read</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  </div>
                  {questions.filter((q) => linkedStudyIdFor(q, studies) === study.id).map((q) => <button key={q.id} type="button" onClick={() => setReadingQuestion(q)} className="ml-1 mt-2 block max-w-full truncate text-left text-xs text-indigo-700 hover:underline dark:text-indigo-400">{q.status === 'answered' ? '✓ ' : '• '}{q.question}</button>)}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ReasoningReaderModal
        payload={liveReadingStudy ? { type: 'study', item: liveReadingStudy } : null}
        onClose={() => setReadingStudy(null)}
        onEditStudy={onEditStudy}
        onDeleteStudy={onDeleteStudy}
      />
      <ReasoningReaderModal payload={readingQuestion ? { type: 'question', item: readingQuestion } : null} onClose={() => setReadingQuestion(null)} onUpdateQuestion={onUpdateQuestion} onDeleteQuestion={onDeleteQuestion} />
    </div>
  );
};
