import React, { useState } from 'react';
import { FlaskConical, FolderPlus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { ApplicationLayout } from '../../../layouts/ApplicationLayout';
import { ToolEditor } from '../components/ToolEditor';
import { ToolTester } from '../components/ToolTester';
import { Empty, fieldClass } from '../components/ui';
import { AssistantData, Perform } from '../hooks/useAssistant';
import { assistantService } from '../services/assistantService';
import { Tool, ToolCategory, ToolKind } from '../types';

const KIND_LABEL: Record<ToolKind, string> = {
  builtin: 'Built-in',
  http: 'Web API',
  openrouter: 'OpenRouter',
};

export const ToolsSection: React.FC<{ data: AssistantData; perform: Perform }> = ({
  data,
  perform,
}) => {
  const { tools, categories } = data;
  const [active, setActive] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Tool | null | undefined>(undefined);
  const [testing, setTesting] = useState<Tool | null>(null);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const visible = tools.filter((tool) => {
    if (active && tool.category !== active) return false;
    const text = `${tool.name} ${tool.key} ${tool.description}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  // Only act on what the user can currently see.
  const chosen = visible.filter((tool) => picked.has(tool.id));
  const category = categories.find((c) => c.id === active);

  const choose = (id: string | null) => {
    setActive(id);
    setPicked(new Set());
  };

  const addCategory = async () => {
    const name = window.prompt('Name of the new category')?.trim();
    if (!name) return;
    await perform(async () => {
      const created = await assistantService.saveCategory(undefined, {
        name,
        order: Math.max(0, ...categories.map((c) => c.order)) + 1,
      });
      choose(created.id);
    });
  };

  const renameCategory = (item: ToolCategory) => {
    const name = window.prompt('New name', item.name)?.trim();
    if (name && name !== item.name) {
      perform(() => assistantService.saveCategory(item.id, { name }));
    }
  };

  const deleteCategory = async (item: ToolCategory) => {
    if (!window.confirm(`Delete ${item.name}? Its tools move to General.`)) return;
    if (await perform(() => assistantService.deleteCategory(item.id))) choose(null);
  };

  const tab = (id: string | null, label: string, count: number) => (
    <button
      key={id ?? 'all'}
      type="button"
      aria-pressed={active === id}
      onClick={() => choose(id)}
      className={`min-h-[40px] px-3 rounded-xl flex items-center justify-between gap-3 text-sm font-medium whitespace-nowrap lg:w-full ${
        active === id
          ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
      }`}
    >
      <span>{label}</span>
      <span className="text-xs font-mono-tabular text-slate-500">{count}</span>
    </button>
  );

  return (
    <ApplicationLayout
      title="Tools"
      subtitle="What agents can use. Enable them for an agent in its Tools tab."
      action={
        <Button onClick={() => setEditing(null)}>
          <Plus className="w-4 h-4" /> Add tool
        </Button>
      }
    >
      <div className="lg:grid lg:grid-cols-[210px_minmax(0,1fr)] gap-6 space-y-4 lg:space-y-0">
        <div className="flex lg:flex-col gap-1 overflow-x-auto">
          {tab(null, 'All tools', tools.length)}
          {categories.map((c) => tab(c.id, c.name, c.tool_count))}
          <Button size="sm" variant="ghost" onClick={addCategory}>
            <FolderPlus className="w-4 h-4" /> New category
          </Button>
        </div>

        <div className="space-y-3 min-w-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={category ? `Search in ${category.name}...` : 'Search tools...'}
                aria-label="Search tools"
                className={`${fieldClass} pl-10`}
              />
            </div>
            {category && (
              <>
                <Button size="sm" variant="outline" onClick={() => renameCategory(category)}>
                  Rename
                </Button>
                {category.key !== 'general' && (
                  <Button size="sm" variant="danger" onClick={() => deleteCategory(category)}>
                    Delete
                  </Button>
                )}
              </>
            )}
          </div>

          {chosen.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 px-4 py-2 text-sm">
              <span>{chosen.length} selected</span>
              <select
                aria-label="Move selected tools to a category"
                value=""
                onChange={async (e) => {
                  const target = e.target.value;
                  if (
                    await perform(() =>
                      assistantService.moveTools(
                        chosen.map((t) => t.id),
                        target
                      )
                    )
                  )
                    setPicked(new Set());
                }}
                className={`${fieldClass} max-w-[200px]`}
              >
                <option value="">Move to...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {visible.length === 0 ? (
            <Empty title="No tools here">
              Add one, or select tools elsewhere and move them here.
            </Empty>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {visible.map((tool) => (
                <div key={tool.id} className="flex items-start gap-3 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label={`Select ${tool.name}`}
                    checked={picked.has(tool.id)}
                    onChange={() => {
                      const next = new Set(picked);
                      if (!next.delete(tool.id)) next.add(tool.id);
                      setPicked(next);
                    }}
                    className="mt-1 w-4 h-4 accent-indigo-700 shrink-0"
                  />
                  <div className={`flex-1 min-w-0 ${tool.is_enabled ? '' : 'opacity-50'}`}>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {tool.name}
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        {tool.is_available
                          ? KIND_LABEL[tool.kind]
                          : 'No longer in the code'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {tool.description}
                    </p>
                  </div>
                  <div className="flex items-center shrink-0">
                    {tool.kind !== 'openrouter' && tool.is_available && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Try ${tool.name}`}
                        title="Try it"
                        onClick={() => setTesting(tool)}
                      >
                        <FlaskConical className="w-4 h-4" />
                      </Button>
                    )}
                    {tool.kind !== 'builtin' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Edit ${tool.name}`}
                        onClick={() => setEditing(tool)}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                    )}
                    {(tool.kind !== 'builtin' || !tool.is_available) && (
                      <Button
                        size="sm"
                        variant="danger"
                        aria-label={`Delete ${tool.name}`}
                        onClick={() => {
                          if (window.confirm(`Delete ${tool.name}?`)) {
                            perform(() => assistantService.deleteTool(tool.id));
                          }
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={tool.is_enabled}
                      aria-label={`${tool.name} available to agents`}
                      onClick={() =>
                        perform(() =>
                          assistantService.saveTool(tool.id, {
                            is_enabled: !tool.is_enabled,
                          })
                        )
                      }
                      className="min-h-[38px] px-2 flex items-center"
                    >
                      <span
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
                          tool.is_enabled
                            ? 'bg-indigo-700 dark:bg-indigo-500'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                            tool.is_enabled ? 'translate-x-4' : ''
                          }`}
                        />
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {editing !== undefined && (
        <ToolEditor
          tool={editing}
          categories={categories}
          initialCategory={active ?? undefined}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            perform(async () => undefined);
          }}
        />
      )}
      {testing && <ToolTester tool={testing} onClose={() => setTesting(null)} />}
    </ApplicationLayout>
  );
};
