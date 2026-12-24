import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { Tool, ToolCategory } from '../types';
import { fieldClass } from './ui';

interface ToolPickerProps {
  categories: ToolCategory[];
  tools: Tool[];
  selected: string[];
  onChange: (ids: string[]) => void;
}

const CategoryCheckbox: React.FC<{
  label: string;
  state: 'all' | 'some' | 'none';
  onToggle: () => void;
}> = ({ label, state, onToggle }) => (
  <input
    type="checkbox"
    aria-label={label}
    checked={state === 'all'}
    ref={(node) => {
      if (node) node.indeterminate = state === 'some';
    }}
    onChange={onToggle}
    className="w-4 h-4 accent-indigo-700 shrink-0 cursor-pointer"
  />
);

export const ToolPicker: React.FC<ToolPickerProps> = ({
  categories,
  tools,
  selected,
  onChange,
}) => {
  const [query, setQuery] = useState('');
  const [onlySelected, setOnlySelected] = useState(false);
  const chosen = useMemo(() => new Set(selected), [selected]);
  // Start with the categories already in use open.
  const [open, setOpen] = useState<Set<string>>(
    () => new Set(tools.filter((t) => chosen.has(t.id)).map((t) => t.category))
  );

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const groups = categories
    .map((category) => ({
      category,
      items: tools.filter((tool) => {
        if (tool.category !== category.id || !tool.is_available) return false;
        if (onlySelected && !chosen.has(tool.id)) return false;
        const text =
          `${tool.name} ${tool.key} ${tool.description} ${category.name}`.toLowerCase();
        return words.every((word) => text.includes(word));
      }),
    }))
    .filter((group) => group.items.length > 0);

  const set = (ids: string[], on: boolean) => {
    const next = new Set(chosen);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    onChange([...next]);
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${tools.length} tools or a category...`}
          aria-label="Search tools"
          className={`${fieldClass} pl-10`}
        />
      </div>
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={onlySelected}
            onChange={(e) => setOnlySelected(e.target.checked)}
            className="w-4 h-4 accent-indigo-700"
          />
          Show only enabled ({chosen.size})
        </label>
        <button
          type="button"
          onClick={() => onChange([])}
          className="font-medium hover:text-slate-900 dark:hover:text-slate-100 px-2 py-1"
        >
          Clear all
        </button>
      </div>
      {chosen.size > 40 && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          Models choose less reliably, and cost more, with this many tools at once.
        </p>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
        {groups.length === 0 && (
          <p className="p-4 text-sm text-slate-500">No tools match.</p>
        )}
        {groups.map(({ category, items }) => {
          const count = items.filter((t) => chosen.has(t.id)).length;
          const state = count === 0 ? 'none' : count === items.length ? 'all' : 'some';
          const isOpen = words.length > 0 || onlySelected || open.has(category.id);
          return (
            <div key={category.id}>
              <div className="flex items-center gap-3 px-3.5">
                <CategoryCheckbox
                  label={`Enable every tool in ${category.name}`}
                  state={state}
                  onToggle={() => set(items.map((t) => t.id), state !== 'all')}
                />
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => {
                    const next = new Set(open);
                    if (!next.delete(category.id)) next.add(category.id);
                    setOpen(next);
                  }}
                  className="flex-1 min-h-[48px] flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {category.name}
                  </span>
                  <span className="flex items-center gap-2 text-xs text-slate-500">
                    {count} of {items.length}
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </span>
                </button>
              </div>
              {isOpen && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 px-3.5 pb-3">
                  {items.map((tool) => (
                    <label
                      key={tool.id}
                      className="flex items-start gap-3 py-2 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={chosen.has(tool.id)}
                        onChange={(e) => set([tool.id], e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-indigo-700 shrink-0"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm text-slate-900 dark:text-slate-100">
                          {tool.name}
                          {!tool.is_enabled && (
                            <span className="text-xs text-amber-700 dark:text-amber-400">
                              {' '}
                              (switched off)
                            </span>
                          )}
                        </span>
                        <span className="block text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {tool.description}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
