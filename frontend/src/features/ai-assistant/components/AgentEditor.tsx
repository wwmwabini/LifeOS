import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { AssistantData, errorText } from '../hooks/useAssistant';
import { assistantService } from '../services/assistantService';
import { Agent, AgentStatus, MemoryMode } from '../types';
import { ModelField } from './ModelField';
import { fromDraft, OptionsForm, toDraft } from './OptionsForm';
import { SecretInput } from './SecretInput';
import { ToolPicker } from './ToolPicker';
import { Check, ErrorNote, Field, fieldClass } from './ui';

type Tab = 'about' | 'model' | 'tools' | 'memory';

interface AgentEditorProps {
  agent: Agent | null;
  data: AssistantData;
  onClose: () => void;
  onSaved: () => void;
}

export const AgentEditor: React.FC<AgentEditorProps> = ({
  agent,
  data,
  onClose,
  onSaved,
}) => {
  const [tab, setTab] = useState<Tab>('about');
  const [form, setForm] = useState({
    name: agent?.name ?? '',
    description: agent?.description ?? '',
    system_prompt: agent?.system_prompt ?? '',
    status: agent?.status ?? ('active' as AgentStatus),
    model: agent?.model ?? '',
    memory_mode: agent?.memory_mode ?? ('default' as MemoryMode),
    memory: agent?.memory ?? null,
    memory_private: agent?.memory_private ?? false,
    memory_auto_recall: agent?.memory_auto_recall ?? true,
    memory_auto_save: agent?.memory_auto_save ?? false,
    tools: agent?.tools ?? [],
    max_rounds: agent?.max_rounds ?? 20,
    max_cost_usd: agent?.max_cost_usd ?? null,
  });
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [draft, setDraft] = useState(() => toDraft(data.options, agent?.options ?? {}));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const update = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const { settings } = data;
  const model = data.models.find((m) => m.id === (form.model.trim() || settings.default_model));
  const memoryId =
    form.memory_mode === 'custom'
      ? form.memory
      : form.memory_mode === 'default'
        ? settings.default_memory
        : null;
  const memory = data.memories.find((m) => m.id === memoryId);

  const submit = async () => {
    if (!form.name.trim()) {
      setTab('about');
      setError('Give the agent a name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await assistantService.saveAgent(agent?.id, {
        ...form,
        model: form.model.trim(),
        options: fromDraft(data.options, draft),
        ...(apiKey === null ? {} : { openrouter_api_key: apiKey }),
      });
      onSaved();
    } catch (e) {
      setError(errorText(e));
      setSaving(false);
    }
  };

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'about', label: 'Role & prompt' },
    { id: 'model', label: 'Model & OpenRouter' },
    { id: 'tools', label: `Tools (${form.tools.length})` },
    { id: 'memory', label: 'Memory' },
  ];

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={agent ? `Configure ${agent.name}` : 'Create agent'}
      maxWidthClass="md:max-w-4xl md:h-[85vh] h-[92vh]"
      footer={
        <div className="space-y-3">
          <ErrorNote message={error} />
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={saving}>
              {saving ? 'Saving...' : 'Save agent'}
            </Button>
          </div>
        </div>
      }
    >
      <div
        role="tablist"
        className="flex gap-1 p-1 mb-5 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-medium whitespace-nowrap flex-1 ${
              tab === item.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'about' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Name" className="sm:col-span-2">
              <input
                type="text"
                maxLength={120}
                value={form.name}
                onChange={(e) => update({ name: e.target.value })}
                className={fieldClass}
              />
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => update({ status: e.target.value as AgentStatus })}
                className={fieldClass}
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="draft">Draft</option>
              </select>
            </Field>
          </div>
          <Field label="What this agent does" help="For your own reference.">
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => update({ description: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <Field
            label="System prompt"
            help="The agent's instructions. Today's date and relevant memories are added automatically."
          >
            <textarea
              rows={16}
              value={form.system_prompt}
              onChange={(e) => update({ system_prompt: e.target.value })}
              className={`${fieldClass} leading-relaxed`}
            />
          </Field>
        </div>
      )}

      {tab === 'model' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ModelField
              label="Model"
              value={form.model}
              onChange={(value) => update({ model: value })}
              models={data.models}
              fallback={settings.default_model}
            />
            <Field label="OpenRouter key" help="Leave blank to use the key from Settings.">
              <SecretInput
                hint={agent?.openrouter_api_key ?? ''}
                value={apiKey}
                onChange={setApiKey}
                placeholder={
                  settings.openrouter_api_key
                    ? `Default (${settings.openrouter_api_key})`
                    : 'sk-or-v1-...'
                }
              />
            </Field>
            <Field
              label="Maximum steps per run"
              help="One step is one model response, usually with a few tool calls."
            >
              <input
                type="number"
                min={1}
                max={100}
                value={form.max_rounds}
                onChange={(e) => update({ max_rounds: Number(e.target.value) })}
                className={fieldClass}
              />
            </Field>
            <Field
              label="Spending limit per run (USD)"
              help="Once reached, the agent gets one last response to finish. Blank for no limit."
            >
              <input
                type="number"
                min={0}
                step={0.1}
                value={form.max_cost_usd ?? ''}
                onChange={(e) => update({ max_cost_usd: e.target.value || null })}
                className={fieldClass}
              />
            </Field>
          </div>
          <OptionsForm
            specs={data.options}
            draft={draft}
            onChange={setDraft}
            inherited={settings.default_options}
            model={model}
          />
        </div>
      )}

      {tab === 'tools' && (
        <ToolPicker
          categories={data.categories}
          tools={data.tools}
          selected={form.tools}
          onChange={(tools) => update({ tools })}
        />
      )}

      {tab === 'memory' && (
        <div className="space-y-4">
          <Field label="Memory">
            <select
              value={form.memory_mode === 'custom' ? (form.memory ?? '') : form.memory_mode}
              onChange={(e) => {
                const value = e.target.value;
                update(
                  value === 'default' || value === 'none'
                    ? { memory_mode: value, memory: null }
                    : { memory_mode: 'custom', memory: value }
                );
              }}
              className={fieldClass}
            >
              <option value="default">
                Default (
                {data.memories.find((m) => m.id === settings.default_memory)?.name ?? 'none'})
              </option>
              <option value="none">No memory</option>
              {data.memories.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
          {memory && (
            <div className="space-y-2">
              <Check
                label="Recall automatically"
                help="Look up related memories before starting each task."
                checked={form.memory_auto_recall}
                onChange={(v) => update({ memory_auto_recall: v })}
              />
              {memory.provider === 'mem0' && (
                <Check
                  label="Learn from every run"
                  help="Send each task and answer to mem0, which extracts facts worth keeping."
                  checked={form.memory_auto_save}
                  onChange={(v) => update({ memory_auto_save: v })}
                />
              )}
              <Check
                label="Keep separate from other agents"
                help="This agent only sees what it saved itself."
                checked={form.memory_private}
                onChange={(v) => update({ memory_private: v })}
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-2">
                To let the agent save facts itself, enable the Memory tools.
              </p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};
