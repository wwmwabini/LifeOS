import React, { useState } from 'react';
import {
  Archive,
  BookOpen,
  ChevronRight,
  Layers,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { ViewLayoutMode } from '../../../types';
import { ReasoningReaderModal } from '../components/ReasoningReaderModal';
import { ViewModeToggle } from '../components/ViewModeToggle';
import { StudyTopic, StudyTopicStatus } from '../types';

interface StudyTopicsPageProps {
  topics: StudyTopic[];
  onSaveTopic: (
    input: Omit<StudyTopic, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => void;
  onUpdateTopic: (id: string, patch: Partial<StudyTopic>) => void;
  onDeleteTopic: (id: string) => void;
}

type TopicFilter = 'all' | StudyTopicStatus;

const STATUS_LABELS: Record<StudyTopicStatus, string> = {
  active: 'Active Study',
  planned: 'Planned',
  archived: 'Old / Archived',
};

export const StudyTopicsPage: React.FC<StudyTopicsPageProps> = ({
  topics,
  onSaveTopic,
  onUpdateTopic,
  onDeleteTopic,
}) => {
  const [filter, setFilter] = useState<TopicFilter>('all');
  const [viewMode, setViewMode] = useState<ViewLayoutMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [readingTopic, setReadingTopic] = useState<StudyTopic | null>(null);

  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<StudyTopic | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [keyScriptures, setKeyScriptures] = useState('');
  const [status, setStatus] = useState<StudyTopicStatus>('active');
  const [summary, setSummary] = useState('');
  const [reasoning, setReasoning] = useState('');
  const [questionsText, setQuestionsText] = useState('');

  const openNewComposer = () => {
    setEditingTopic(null);
    setTitle('');
    setCategory('');
    setKeyScriptures('');
    setStatus('active');
    setSummary('');
    setReasoning('');
    setQuestionsText('');
    setIsComposerOpen(true);
  };

  const openEditComposer = (topic: StudyTopic) => {
    setEditingTopic(topic);
    setTitle(topic.title);
    setCategory(topic.category);
    setKeyScriptures(topic.keyScriptures);
    setStatus(topic.status);
    setSummary(topic.summary);
    setReasoning(topic.reasoning);
    setQuestionsText(topic.guidingQuestions.join('\n'));
    setIsComposerOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const guidingQuestions = questionsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    onSaveTopic({
      id: editingTopic?.id,
      title: title.trim(),
      category: category.trim() || 'Bible Theme',
      keyScriptures: keyScriptures.trim(),
      status,
      summary: summary.trim(),
      reasoning: reasoning.trim(),
      guidingQuestions,
    });
    setIsComposerOpen(false);
  };

  const counts = {
    all: topics.length,
    active: topics.filter((t) => t.status === 'active').length,
    planned: topics.filter((t) => t.status === 'planned').length,
    archived: topics.filter((t) => t.status === 'archived').length,
  };

  const filtered = topics.filter((t) => {
    if (filter !== 'all' && t.status !== filter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      t.title.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.keyScriptures.toLowerCase().includes(q) ||
      t.summary.toLowerCase().includes(q) ||
      t.reasoning.toLowerCase().includes(q)
    );
  });

  const liveReadingTopic = readingTopic
    ? topics.find((t) => t.id === readingTopic.id) || null
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Study Topics
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Organize thematic deep dives, prepare reasoning notes, and revisit archived topics anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewComposer}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Study Topic</span>
        </button>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto max-w-full">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'active', label: `Active (${counts.active})` },
              { id: 'planned', label: `Planned (${counts.planned})` },
              { id: 'archived', label: `Old Topics (${counts.archived})` },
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
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics or reasoning..."
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
          <Layers className="w-7 h-7 text-slate-400 mx-auto" />
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
            No study topics match this view
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Create a study topic to synthesize key scriptures, guiding questions, and your reasoning notes.
          </p>
          <button
            type="button"
            onClick={openNewComposer}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-700 text-white text-sm font-medium inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Create Study Topic</span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => setReadingTopic(topic)}
              className="text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className={`font-medium ${
                      topic.status === 'active'
                        ? 'text-indigo-700 dark:text-indigo-400'
                        : topic.status === 'archived'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {STATUS_LABELS[topic.status]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{topic.category}</span>
                </div>

                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  {topic.title}
                </h2>

                {topic.keyScriptures && (
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300 line-clamp-1">
                    {topic.keyScriptures}
                  </p>
                )}

                <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-3 leading-relaxed">
                  {topic.summary || topic.reasoning}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-medium text-indigo-700 dark:text-indigo-400">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Read Reasoning</span>
                </span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {filtered.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => setReadingTopic(topic)}
              className="w-full text-left px-4 sm:px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex items-center justify-between gap-4 min-h-[68px]"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className={`font-medium ${
                      topic.status === 'active'
                        ? 'text-indigo-700 dark:text-indigo-400'
                        : topic.status === 'archived'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {STATUS_LABELS[topic.status]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{topic.category}</span>
                  {topic.keyScriptures && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{topic.keyScriptures}</span>
                    </>
                  )}
                </div>
                <div className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {topic.title}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {topic.summary || topic.reasoning}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 text-xs font-medium text-indigo-700 dark:text-indigo-400">
                <span className="hidden sm:inline">Read Reasoning</span>
                {topic.status === 'archived' ? (
                  <Archive className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      <ReasoningReaderModal
        payload={liveReadingTopic ? { type: 'topic', item: liveReadingTopic } : null}
        onClose={() => setReadingTopic(null)}
        onEditTopic={openEditComposer}
        onUpdateTopic={onUpdateTopic}
        onDeleteTopic={onDeleteTopic}
      />

      {isComposerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="topic-composer-title"
        >
          <div className="w-full md:max-w-2xl bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl h-[92vh] md:h-auto md:max-h-[90vh] flex flex-col">
            <div className="md:hidden pt-3 pb-1 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2
                id="topic-composer-title"
                className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                {editingTopic ? 'Edit Study Topic' : 'New Study Topic'}
              </h2>
              <button
                type="button"
                onClick={() => setIsComposerOpen(false)}
                aria-label="Close topic editor"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Topic title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., How Jehovah Uses Covenants to Reveal His Purpose"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Category
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g., Prophecy, Worship"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Key scriptures
                  </label>
                  <input
                    type="text"
                    value={keyScriptures}
                    onChange={(e) => setKeyScriptures(e.target.value)}
                    placeholder="e.g., Gen 12:1-3; Gal 3:16"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StudyTopicStatus)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  >
                    <option value="active">Active Study</option>
                    <option value="planned">Planned</option>
                    <option value="archived">Old / Archived</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Short summary
                </label>
                <input
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="One-sentence focus of this topic..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Reasoning & scriptural synthesis
                </label>
                <textarea
                  rows={5}
                  value={reasoning}
                  onChange={(e) => setReasoning(e.target.value)}
                  placeholder="Write out your line of reasoning, connections between verses, and conclusions..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Guiding questions (one per line)
                </label>
                <textarea
                  rows={3}
                  value={questionsText}
                  onChange={(e) => setQuestionsText(e.target.value)}
                  placeholder="Question 1&#10;Question 2"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div className="pt-2 pb-safe flex justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsComposerOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-medium"
                >
                  {editingTopic ? 'Update Topic' : 'Save Topic'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
