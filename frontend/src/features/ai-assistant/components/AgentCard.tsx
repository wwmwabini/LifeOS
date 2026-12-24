import React from 'react';
import { MessageSquare, Play, Settings2, Trash2, Wrench } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Agent, AgentStatus } from '../types';

interface AgentCardProps {
  agent: Agent;
  defaultModel: string;
  onRun: () => void;
  onChat: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const STATUS: Record<AgentStatus, { label: string; className: string }> = {
  active: { label: 'Active', className: 'text-emerald-700 dark:text-emerald-400' },
  paused: { label: 'Paused', className: 'text-amber-700 dark:text-amber-400' },
  draft: { label: 'Draft', className: 'text-indigo-700 dark:text-indigo-400' },
};

export const AgentCard: React.FC<AgentCardProps> = ({
  agent,
  defaultModel,
  onRun,
  onChat,
  onEdit,
  onDelete,
}) => (
  <article className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0">
        <span className={`font-medium ${STATUS[agent.status].className}`}>
          {STATUS[agent.status].label}
        </span>
        <span className="truncate">{agent.model || defaultModel}</span>
      </div>
      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
        {agent.name}
      </h3>
      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
        {agent.description}
      </p>
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Wrench className="w-3.5 h-3.5" />
        {agent.tools.length} tools enabled
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Button size="sm" onClick={onRun} disabled={agent.status === 'paused'}>
        <Play className="w-3.5 h-3.5" />
        Give a task
      </Button>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="outline" onClick={onChat} disabled={agent.status === 'paused'}>
          <MessageSquare className="w-3.5 h-3.5" />
          Chat
        </Button>
        <Button size="sm" variant="outline" onClick={onEdit}>
          <Settings2 className="w-3.5 h-3.5" />
          Configure
        </Button>
        <Button
          size="sm"
          variant="danger"
          onClick={onDelete}
          aria-label={`Delete ${agent.name}`}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  </article>
);
