import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Modal } from '../../../components/ui/Modal';
import { ApplicationLayout } from '../../../layouts/ApplicationLayout';
import { SecretInput } from '../components/SecretInput';
import { Check, ErrorNote, Field, fieldClass } from '../components/ui';
import { AssistantData, errorText, Perform } from '../hooks/useAssistant';
import { assistantService } from '../services/assistantService';
import { MemoryItem, MemoryStore } from '../types';

const PROVIDER_LABEL = { local: 'Built-in', mem0: 'mem0' };

const MemoryEditor: React.FC<{
  store: MemoryStore | null;
  onClose: () => void;
  onSaved: () => void;
}> = ({ store, onClose, onSaved }) => {
  const [form, setForm] = useState({
    name: store?.name ?? '',
    provider: store?.provider ?? ('mem0' as MemoryStore['provider']),
    base_url: store?.base_url ?? '',
    namespace: store?.namespace ?? '',
    top_k: store?.top_k ?? 8,
    threshold: store?.threshold ?? 0.1,
    rerank: store?.rerank ?? false,
  });
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const update = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const submit = async () => {
    setError(null);
    try {
      await assistantService.saveMemory(store?.id, {
        ...form,
        ...(apiKey === null ? {} : { api_key: apiKey }),
      });
      onSaved();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={store ? `Edit ${store.name}` : 'Add memory'}
      footer={
        <div className="space-y-3">
          <ErrorNote message={error} />
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={!form.name.trim()}>
              Save memory
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Name">
          <input
            type="text"
            value={form.name}
            onChange={(e) => update({ name: e.target.value })}
            className={fieldClass}
          />
        </Field>
        <Field
          label="Provider"
          help="Built-in memory matches keywords; mem0 matches meaning."
        >
          <select
            value={form.provider}
            onChange={(e) => update({ provider: e.target.value as MemoryStore['provider'] })}
            className={fieldClass}
          >
            <option value="mem0">mem0 Platform</option>
            <option value="local">Built-in (stored in this app)</option>
          </select>
        </Field>
        {form.provider === 'mem0' && (
          <>
            <Field label="mem0 API key">
              <SecretInput
                hint={store?.api_key ?? ''}
                value={apiKey}
                onChange={setApiKey}
                placeholder="m0-..."
              />
            </Field>
            <Field label="Server URL" help="Leave blank for api.mem0.ai.">
              <input
                type="url"
                value={form.base_url}
                onChange={(e) => update({ base_url: e.target.value })}
                className={fieldClass}
              />
            </Field>
            <Field label="Minimum relevance" help="0 to 1. Lower returns looser matches.">
              <input
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={form.threshold}
                onChange={(e) => update({ threshold: Number(e.target.value) })}
                className={fieldClass}
              />
            </Field>
          </>
        )}
        <Field label="Memories per search">
          <input
            type="number"
            min={1}
            max={100}
            value={form.top_k}
            onChange={(e) => update({ top_k: Number(e.target.value) })}
            className={fieldClass}
          />
        </Field>
        <Field
          label="Namespace"
          help="Whose memories these are (mem0 user_id). Created for you when blank."
        >
          <input
            type="text"
            value={form.namespace}
            onChange={(e) => update({ namespace: e.target.value })}
            className={fieldClass}
          />
        </Field>
        {form.provider === 'mem0' && (
          <Check
            label="Rerank results"
            help="Better order, slightly slower."
            checked={form.rerank}
            onChange={(v) => update({ rerank: v })}
          />
        )}
      </div>
    </Modal>
  );
};

const MemoryItems: React.FC<{ store: MemoryStore }> = ({ store }) => {
  const [items, setItems] = useState<MemoryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');

  const load = useCallback(async () => {
    try {
      setItems(await assistantService.getMemoryItems(store.id));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [store]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (change: () => Promise<unknown>) => {
    try {
      await change();
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <div className="space-y-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          act(() => assistantService.addMemoryItem(store.id, text)).then(() => setText(''));
        }}
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Tell your agents something, e.g. I am studying Isaiah this month"
          aria-label="New memory"
          className={fieldClass}
        />
        <Button type="submit" variant="outline">
          Add
        </Button>
      </form>
      <ErrorNote message={error} />
      {items?.length === 0 && (
        <p className="text-xs text-slate-500">Nothing remembered yet.</p>
      )}
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {items?.map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-3 py-2 text-sm">
            <span className="min-w-0 break-words">{item.content}</span>
            <button
              type="button"
              aria-label="Forget this"
              onClick={() => act(() => assistantService.deleteMemoryItem(store.id, item.id))}
              className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const MemorySection: React.FC<{ data: AssistantData; perform: Perform }> = ({
  data,
  perform,
}) => {
  const [editing, setEditing] = useState<MemoryStore | null | undefined>(undefined);
  const defaultId = data.settings.default_memory;

  return (
    <ApplicationLayout
      title="Memory"
      subtitle="What agents remember about you between tasks. Several agents can share one memory."
      action={
        <Button onClick={() => setEditing(null)}>
          <Plus className="w-4 h-4" /> Add memory
        </Button>
      }
    >
      {data.memories.map((store) => (
        <Card key={store.id} className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold">{store.name}</h2>
              <p className="text-xs text-slate-500">
                {PROVIDER_LABEL[store.provider]}
                {store.id === defaultId && ', used by default'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {store.id !== defaultId && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    perform(() => assistantService.saveSettings({ default_memory: store.id }))
                  }
                >
                  Make default
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Edit ${store.name}`}
                onClick={() => setEditing(store)}
              >
                <Pencil className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant="danger"
                aria-label={`Delete ${store.name}`}
                onClick={() => {
                  const note =
                    store.provider === 'local'
                      ? 'Everything in it is erased.'
                      : 'Your data at mem0 is not touched.';
                  if (window.confirm(`Delete ${store.name}? ${note}`)) {
                    perform(() => assistantService.deleteMemory(store.id));
                  }
                }}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
          <MemoryItems store={store} />
        </Card>
      ))}
      {editing !== undefined && (
        <MemoryEditor
          store={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            perform(async () => undefined);
          }}
        />
      )}
    </ApplicationLayout>
  );
};
