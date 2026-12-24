import React from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { ApplicationLayout } from '../../../layouts/ApplicationLayout';
import { RUN_STATUS } from '../components/RunView';
import { Empty } from '../components/ui';
import { Perform } from '../hooks/useAssistant';
import { assistantService } from '../services/assistantService';
import { isLive, RunSummary } from '../types';

export const ActivitySection: React.FC<{
  runs: RunSummary[];
  perform: Perform;
  onOpen: (id: string) => void;
}> = ({ runs, perform, onOpen }) => (
  <ApplicationLayout title="Activity" subtitle="Tasks your agents have worked on.">
    {runs.length === 0 ? (
      <Empty title="Nothing yet">Give an agent a task to see it here.</Empty>
    ) : (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {runs.map((run) => (
          <div key={run.id} className="flex items-center gap-2 pr-2">
            <button
              type="button"
              onClick={() => onOpen(run.id)}
              className="flex-1 min-w-0 text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
            >
              <div className="text-sm font-medium truncate">{run.task}</div>
              <div className="flex flex-wrap items-center gap-x-3 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <span
                  className={`font-medium inline-flex items-center gap-1 ${RUN_STATUS[run.status].className}`}
                >
                  {isLive(run) && <Loader2 className="w-3 h-3 animate-spin" />}
                  {RUN_STATUS[run.status].label}
                </span>
                <span>{run.agent_name}</span>
                <span>{new Date(run.created_at).toLocaleString()}</span>
                <span>${Number(run.cost_usd).toFixed(4)}</span>
              </div>
            </button>
            {!isLive(run) && (
              <button
                type="button"
                aria-label="Delete this run"
                onClick={() => {
                  if (window.confirm('Delete this run? Study packs it made are kept.')) {
                    perform(() => assistantService.deleteRun(run.id));
                  }
                }}
                className="p-2 text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
      </div>
    )}
  </ApplicationLayout>
);
