import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { ApplicationLayout } from '../../../layouts/ApplicationLayout';
import { AgentCard } from '../components/AgentCard';
import { ChatDialog } from '../components/ChatDialog';
import { AgentEditor } from '../components/AgentEditor';
import { Empty, ErrorNote, Field, fieldClass } from '../components/ui';
import { AssistantData, errorText, Perform } from '../hooks/useAssistant';
import { assistantService } from '../services/assistantService';
import { Agent, AssistantSection } from '../types';

interface AgentsSectionProps {
  data: AssistantData;
  perform: Perform;
  onRunStarted: (runId: string) => void;
  onNavigate: (section: AssistantSection) => void;
}

const TaskDialog: React.FC<{
  agent: Agent;
  onClose: () => void;
  onStarted: (runId: string) => void;
}> = ({ agent, onClose, onStarted }) => {
  const [task, setTask] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onStarted((await assistantService.runAgent(agent.id, task)).id);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={agent.name} subtitle={agent.description}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Task">
          <textarea
            autoFocus
            rows={5}
            value={task}
            onChange={(e) => setTask(e.target.value)}
            placeholder="e.g. Prepare material on the ransom, focusing on why it had to be a perfect human life."
            className={fieldClass}
          />
        </Field>
        <ErrorNote message={error} />
        <div className="flex justify-end">
          <Button type="submit" disabled={busy || !task.trim()}>
            {busy ? 'Starting...' : 'Start'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export const AgentsSection: React.FC<AgentsSectionProps> = ({
  data,
  perform,
  onRunStarted,
  onNavigate,
}) => {
  // undefined = closed, null = new agent
  const [editing, setEditing] = useState<Agent | null | undefined>(undefined);
  const [assigning, setAssigning] = useState<Agent | null>(null);
  const [query, setQuery] = useState('');
  const [chatting, setChatting] = useState<Agent | null>(null);
  const needsKey =
    !data.settings.openrouter_api_key && data.agents.some((a) => !a.openrouter_api_key);
  const q = query.toLowerCase();
  const agents = data.agents.filter((a) =>
    `${a.name} ${a.description} ${a.model}`.toLowerCase().includes(q)
  );

  return (
    <ApplicationLayout
      title="Agents"
      subtitle="Each agent has its own prompt, model, memory and tools."
      action={
        <Button onClick={() => setEditing(null)}>
          <Plus className="w-4 h-4" /> Create agent
        </Button>
      }
    >
      {needsKey && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-900 dark:text-amber-200">
          <span>Add your OpenRouter key before giving an agent a task.</span>
          <Button size="sm" variant="secondary" onClick={() => onNavigate('settings')}>
            Open settings
          </Button>
        </div>
      )}
      {data.agents.length > 6 && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search agents..."
          aria-label="Search agents"
          className={fieldClass}
        />
      )}
      {agents.length === 0 ? (
        <Empty title={query ? 'No agents match' : 'No agents yet'}>
          Create one and choose what it may do.
        </Empty>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {agents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              defaultModel={data.settings.default_model}
              onRun={() => setAssigning(agent)}
              onChat={() => setChatting(agent)}
              onEdit={() => setEditing(agent)}
              onDelete={() => {
                if (window.confirm(`Delete ${agent.name}? Its past runs are kept.`)) {
                  perform(() => assistantService.deleteAgent(agent.id));
                }
              }}
            />
          ))}
        </div>
      )}
      {editing !== undefined && (
        <AgentEditor
          agent={editing}
          data={data}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            perform(async () => undefined);
          }}
        />
      )}
      {chatting && (
        <ChatDialog
          agent={chatting}
          onClose={() => {
            setChatting(null);
            perform(async () => undefined);
          }}
        />
      )}
      {assigning && (
        <TaskDialog
          agent={assigning}
          onClose={() => setAssigning(null)}
          onStarted={(id) => {
            setAssigning(null);
            onRunStarted(id);
          }}
        />
      )}
    </ApplicationLayout>
  );
};
