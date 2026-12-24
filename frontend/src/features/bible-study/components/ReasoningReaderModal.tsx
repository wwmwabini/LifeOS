import React from 'react';
import { CheckCircle2, Edit3, Trash2, X } from 'lucide-react';
import {
  CORE_REFLECTION_PROMPTS,
  QuestionStatus,
  StudyQuestion,
  StudySession,
  StudyTopic,
  StudyTopicStatus,
} from '../types';
import { formatChaptersSummary, formatStudyDate } from '../utils/studyHelpers';

type ReaderPayload =
  | { type: 'study'; item: StudySession }
  | { type: 'question'; item: StudyQuestion }
  | { type: 'topic'; item: StudyTopic };

interface ReasoningReaderModalProps {
  payload: ReaderPayload | null;
  onClose: () => void;
  onEditStudy?: (study: StudySession) => void;
  onDeleteStudy?: (id: string) => void;
  onUpdateQuestion?: (id: string, patch: Partial<StudyQuestion>) => void;
  onDeleteQuestion?: (id: string) => void;
  onEditTopic?: (topic: StudyTopic) => void;
  onUpdateTopic?: (id: string, patch: Partial<StudyTopic>) => void;
  onDeleteTopic?: (id: string) => void;
}

const QUESTION_STATUS_LABEL: Record<QuestionStatus, string> = {
  open: 'Needs Answer',
  researching: 'Researching',
  answered: 'Answered',
};

const TOPIC_STATUS_LABEL: Record<StudyTopicStatus, string> = {
  active: 'Active Study',
  planned: 'Planned',
  archived: 'Archived',
};

export const ReasoningReaderModal: React.FC<ReasoningReaderModalProps> = ({
  payload,
  onClose,
  onEditStudy,
  onDeleteStudy,
  onUpdateQuestion,
  onDeleteQuestion,
  onEditTopic,
  onUpdateTopic,
  onDeleteTopic,
}) => {
  if (!payload) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reasoning-reader-title"
    >
      <div className="w-full md:max-w-3xl bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl h-[90vh] md:h-auto md:max-h-[88vh] flex flex-col">
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {payload.type === 'study' && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{formatStudyDate(payload.item.date)}</span>
                  {payload.item.durationMinutes && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{payload.item.durationMinutes} min</span>
                    </>
                  )}
                  {payload.item.chaptersCovered && payload.item.chaptersCovered.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatChaptersSummary(payload.item.chaptersCovered)}
                      </span>
                    </>
                  )}
                </div>
                <h2
                  id="reasoning-reader-title"
                  className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-0.5"
                >
                  {payload.item.passage}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close reader"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
              <div className="space-y-5">
                {CORE_REFLECTION_PROMPTS.map((prompt) => {
                  const answer = payload.item.reflections[prompt.key];
                  return (
                    <section key={prompt.key} className="space-y-1.5">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        <span className="font-mono-tabular text-xs text-indigo-700 dark:text-indigo-400 mr-2">
                          {prompt.number}.
                        </span>
                        {prompt.question}
                      </h3>
                      <p className="text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
                        {answer.trim() || 'No reflection recorded for this question.'}
                      </p>
                    </section>
                  );
                })}
              </div>

              {payload.item.preStudyResponses && payload.item.preStudyResponses.length > 0 && (
                <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Prepared Passage Questions & Answers
                  </div>
                  {payload.item.preStudyResponses.map((pq, i) => (
                    <div key={pq.id} className="space-y-1">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {i + 1}. {pq.question}
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                        {pq.answer || 'No answer recorded.'}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {payload.item.notes && (
                <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Study Notes & Cross-References
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {payload.item.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="px-5 sm:px-6 py-3.5 pb-safe border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              {onDeleteStudy ? (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteStudy(payload.item.id);
                    onClose();
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Study</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                {onEditStudy && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditStudy(payload.item);
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-medium inline-flex items-center gap-1.5"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Edit Reflections</span>
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {payload.type === 'question' && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className={`font-medium ${
                      payload.item.status === 'answered'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : payload.item.status === 'researching'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-indigo-700 dark:text-indigo-400'
                    }`}
                  >
                    {QUESTION_STATUS_LABEL[payload.item.status]}
                  </span>
                  {payload.item.reference && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{payload.item.reference}</span>
                    </>
                  )}
                  {payload.item.topic && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{payload.item.topic}</span>
                    </>
                  )}
                </div>
                <h2
                  id="reasoning-reader-title"
                  className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 leading-snug"
                >
                  {payload.item.question}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close question reader"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              {onUpdateQuestion && (
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Status
                  </span>
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                    {(['open', 'researching', 'answered'] as QuestionStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onUpdateQuestion(payload.item.id, { status: st })}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          payload.item.status === st
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {QUESTION_STATUS_LABEL[st]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Answer & Scriptural Reasoning
                </label>
                {onUpdateQuestion ? (
                  <textarea
                    rows={6}
                    value={payload.item.answerNotes}
                    onChange={(e) =>
                      onUpdateQuestion(payload.item.id, { answerNotes: e.target.value })
                    }
                    placeholder="Write out the full answer and reasoning discovered..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm sm:text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                ) : (
                  <p className="text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
                    {payload.item.answerNotes || 'No answer recorded yet.'}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    Scripture Reference
                  </label>
                  {onUpdateQuestion ? (
                    <input
                      type="text"
                      value={payload.item.reference}
                      onChange={(e) =>
                        onUpdateQuestion(payload.item.id, { reference: e.target.value })
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  ) : (
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      {payload.item.reference || '—'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    Sources / Cross-References Consulted
                  </label>
                  {onUpdateQuestion ? (
                    <input
                      type="text"
                      value={payload.item.sourceNotes}
                      onChange={(e) =>
                        onUpdateQuestion(payload.item.id, { sourceNotes: e.target.value })
                      }
                      placeholder="Parallel verses, study notes..."
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  ) : (
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      {payload.item.sourceNotes || '—'}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-3.5 pb-safe border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              {onDeleteQuestion ? (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteQuestion(payload.item.id);
                    onClose();
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Question</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                {onUpdateQuestion && payload.item.status !== 'answered' && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateQuestion(payload.item.id, { status: 'answered' });
                      onClose();
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Mark Answered</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium"
                >
                  Done
                </button>
              </div>
            </div>
          </>
        )}

        {payload.type === 'topic' && (
          <>
            <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className={`font-medium ${
                      payload.item.status === 'active'
                        ? 'text-indigo-700 dark:text-indigo-400'
                        : payload.item.status === 'archived'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {TOPIC_STATUS_LABEL[payload.item.status]}
                  </span>
                  {payload.item.category && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{payload.item.category}</span>
                    </>
                  )}
                  {payload.item.keyScriptures && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{payload.item.keyScriptures}</span>
                    </>
                  )}
                </div>
                <h2
                  id="reasoning-reader-title"
                  className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-100 leading-snug"
                >
                  {payload.item.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close topic reader"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              {payload.item.summary && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Topic Overview
                  </div>
                  <p className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed">
                    {payload.item.summary}
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Study Reasoning & Scriptural Synthesis
                </div>
                <p className="text-sm sm:text-[15px] text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                  {payload.item.reasoning.trim() || 'No reasoning notes added yet.'}
                </p>
              </div>

              {payload.item.guidingQuestions.length > 0 && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Key Questions Explored
                  </div>
                  <ol className="space-y-2">
                    {payload.item.guidingQuestions.map((gq, idx) => (
                      <li
                        key={idx}
                        className="text-sm text-slate-700 dark:text-slate-300 flex items-baseline gap-2"
                      >
                        <span className="font-mono-tabular text-xs text-indigo-700 dark:text-indigo-400 shrink-0">
                          {idx + 1}.
                        </span>
                        <span>{gq}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            <div className="px-5 sm:px-6 py-3.5 pb-safe border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                {onDeleteTopic && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteTopic(payload.item.id);
                      onClose();
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete</span>
                  </button>
                )}
                {onUpdateTopic && payload.item.status !== 'archived' && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateTopic(payload.item.id, { status: 'archived' });
                      onClose();
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Move to Archive
                  </button>
                )}
              </div>

              {onEditTopic && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditTopic(payload.item);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-medium inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Edit Topic</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
