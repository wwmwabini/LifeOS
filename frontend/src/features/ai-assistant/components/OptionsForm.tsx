import React, { useMemo } from 'react';
import { OpenRouterModel, OptionSpec, OptionValues } from '../types';
import { Field, fieldClass } from './ui';

/** Form state: every option as the text shown in its input. */
export type OptionDraft = Record<string, string>;

export function toDraft(specs: OptionSpec[], values: OptionValues): OptionDraft {
  const draft: OptionDraft = {};
  for (const spec of specs) {
    const value = values[spec.key];
    if (value === undefined || value === null) continue;
    if (spec.type === 'list') draft[spec.key] = (value as string[]).join('\n');
    else if (spec.type === 'json') draft[spec.key] = JSON.stringify(value, null, 2);
    else draft[spec.key] = String(value);
  }
  return draft;
}

/** Throws a readable error when a value cannot be understood. */
export function fromDraft(specs: OptionSpec[], draft: OptionDraft): OptionValues {
  const values: OptionValues = {};
  for (const spec of specs) {
    const text = (draft[spec.key] ?? '').trim();
    if (!text) continue;
    if (spec.type === 'number' || spec.type === 'integer') values[spec.key] = Number(text);
    else if (spec.type === 'boolean') values[spec.key] = text === 'true';
    else if (spec.type === 'list')
      values[spec.key] = text.split('\n').map((s) => s.trim()).filter(Boolean);
    else if (spec.type === 'json') {
      try {
        values[spec.key] = JSON.parse(text);
      } catch {
        throw new Error(`${spec.label} is not valid JSON.`);
      }
    } else values[spec.key] = text;
  }
  return values;
}

const describe = (value: unknown): string => {
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (Array.isArray(value)) return value.join(', ');
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
};

interface OptionsFormProps {
  specs: OptionSpec[];
  draft: OptionDraft;
  onChange: (draft: OptionDraft) => void;
  /** Defaults an agent inherits; omit when editing the defaults themselves. */
  inherited?: OptionValues;
  model?: OpenRouterModel;
}

export const OptionsForm: React.FC<OptionsFormProps> = ({
  specs,
  draft,
  onChange,
  inherited,
  model,
}) => {
  const groups = useMemo(() => {
    const map = new Map<string, OptionSpec[]>();
    for (const spec of specs) map.set(spec.group, [...(map.get(spec.group) ?? []), spec]);
    return [...map];
  }, [specs]);

  const renderInput = (spec: OptionSpec) => {
    const fallback = inherited?.[spec.key];
    const unset =
      fallback !== undefined ? `Default: ${describe(fallback)}` : 'Not set';
    const props = {
      value: draft[spec.key] ?? '',
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
      ) => onChange({ ...draft, [spec.key]: e.target.value }),
      className: fieldClass,
    };
    if (spec.type === 'boolean' || spec.type === 'enum') {
      const choices =
        spec.type === 'boolean'
          ? [['true', 'On'], ['false', 'Off']]
          : spec.choices.map((c) => [c, c]);
      return (
        <select {...props}>
          <option value="">{unset}</option>
          {choices.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      );
    }
    if (spec.type === 'list' || spec.type === 'json') {
      return (
        <textarea
          {...props}
          rows={2}
          placeholder={spec.type === 'list' ? `${unset} (one per line)` : unset}
          className={`${fieldClass} font-mono-tabular`}
        />
      );
    }
    if (spec.type === 'text') return <input type="text" {...props} placeholder={unset} />;
    return (
      <input
        type="number"
        {...props}
        placeholder={unset}
        min={spec.min ?? undefined}
        max={spec.max ?? undefined}
        step={spec.step ?? (spec.type === 'integer' ? 1 : 'any')}
      />
    );
  };

  return (
    <div className="space-y-2.5">
      {groups.map(([group, items], index) => {
        const changed = items.filter((s) => (draft[s.key] ?? '').trim()).length;
        return (
          <details
            key={group}
            open={index === 0 || undefined}
            className="rounded-xl border border-slate-200 dark:border-slate-800"
          >
            <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200">
              {group}
              {changed > 0 && (
                <span className="ml-2 text-xs font-normal text-indigo-700 dark:text-indigo-400">
                  {changed} set
                </span>
              )}
            </summary>
            <div className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {items.map((spec) => {
                const unsupported =
                  model && spec.param && !model.supported_parameters.includes(spec.param);
                return (
                  <Field
                    key={spec.key}
                    label={
                      unsupported ? `${spec.label} (ignored by this model)` : spec.label
                    }
                    help={spec.help}
                    className={unsupported ? 'opacity-60' : ''}
                  >
                    {renderInput(spec)}
                  </Field>
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
};
