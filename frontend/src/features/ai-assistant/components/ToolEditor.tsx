import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { errorText } from '../hooks/useAssistant';
import { assistantService } from '../services/assistantService';
import { Tool, ToolCategory, ToolParameters } from '../types';
import { ErrorNote, Field, fieldClass } from './ui';

interface ParamRow {
  name: string;
  type: string;
  description: string;
  required: boolean;
  /** Schema details this form does not edit, kept when saving. */
  rest: object;
}

interface HeaderRow {
  name: string;
  value: string;
  secret: boolean;
}

interface ToolEditorProps {
  tool: Tool | null;
  categories: ToolCategory[];
  initialCategory?: string;
  onClose: () => void;
  onSaved: () => void;
}

const toKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^[^a-z]+|_+$/g, '')
    .slice(0, 64);

export const ToolEditor: React.FC<ToolEditorProps> = ({
  tool,
  categories,
  initialCategory,
  onClose,
  onSaved,
}) => {
  const config = tool?.config ?? {};
  const [kind, setKind] = useState<'http' | 'openrouter'>(
    tool?.kind === 'openrouter' ? 'openrouter' : 'http'
  );
  const [name, setName] = useState(tool?.name ?? '');
  const [key, setKey] = useState(tool?.key ?? '');
  const [description, setDescription] = useState(tool?.description ?? '');
  const [category, setCategory] = useState(
    tool?.category ?? initialCategory ?? categories[0]?.id ?? ''
  );
  const [method, setMethod] = useState(String(config.method ?? 'GET'));
  const [url, setUrl] = useState(String(config.url ?? ''));
  const [serverType, setServerType] = useState(
    String(config.type ?? 'openrouter:web_search')
  );
  const [serverParams, setServerParams] = useState(
    JSON.stringify(kind === 'openrouter' ? (config.parameters ?? {}) : {}, null, 2)
  );
  const [params, setParams] = useState<ParamRow[]>(() =>
    Object.entries(tool?.parameters.properties ?? {}).map(
      ([paramName, { type, description: text, ...rest }]) => ({
        name: paramName,
        type: type ?? 'string',
        description: text ?? '',
        required: tool?.parameters.required?.includes(paramName) ?? false,
        rest,
      })
    )
  );
  const [headers, setHeaders] = useState<HeaderRow[]>(() => [
    ...Object.entries((config.headers ?? {}) as Record<string, string>).map(
      ([header, value]) => ({ name: header, value, secret: false })
    ),
    ...(tool?.secret_header_names ?? []).map((header) => ({
      name: header,
      value: '',
      secret: true,
    })),
  ]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const patchRow = <T,>(rows: T[], index: number, patch: Partial<T>) =>
    rows.map((row, i) => (i === index ? { ...row, ...patch } : row));

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      const body: Parameters<typeof assistantService.saveTool>[1] = {
        kind,
        name: name.trim(),
        key: key.trim() || toKey(name),
        description: description.trim(),
        category,
      };
      if (kind === 'http') {
        const named = headers.filter((h) => h.name.trim());
        const pick = (secret: boolean) =>
          Object.fromEntries(
            named.filter((h) => h.secret === secret).map((h) => [h.name.trim(), h.value])
          );
        const rows = params.filter((p) => p.name.trim());
        const schema: ToolParameters = {
          type: 'object',
          properties: Object.fromEntries(
            rows.map((p) => [
              p.name.trim(),
              { ...p.rest, type: p.type, description: p.description },
            ])
          ),
          required: rows.filter((p) => p.required).map((p) => p.name.trim()),
        };
        body.parameters = schema;
        body.config = { ...config, method, url: url.trim(), headers: pick(false) };
        body.secret_headers = pick(true);
      } else {
        let parameters: unknown;
        try {
          parameters = JSON.parse(serverParams.trim() || '{}');
        } catch {
          throw new Error('Settings are not valid JSON.');
        }
        body.config = { type: serverType.trim(), parameters };
      }
      await assistantService.saveTool(tool?.id, body);
      onSaved();
    } catch (e) {
      setError(errorText(e));
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={tool ? `Edit ${tool.name}` : 'Add a tool'}
      maxWidthClass="md:max-w-3xl"
      footer={
        <div className="space-y-3">
          <ErrorNote message={error} />
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={saving || !name.trim() || !description.trim()}>
              {saving ? 'Saving...' : 'Save tool'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Name">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Exchange rate"
              className={fieldClass}
            />
          </Field>
          <Field label="Category">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={fieldClass}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Type">
            <select
              value={kind}
              disabled={Boolean(tool)}
              onChange={(e) => setKind(e.target.value as 'http' | 'openrouter')}
              className={fieldClass}
            >
              <option value="http">Web API (HTTP request)</option>
              <option value="openrouter">OpenRouter server tool</option>
            </select>
          </Field>
          <Field label="Function name" help="What the model calls. Filled in from the name.">
            <input
              type="text"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder={toKey(name) || 'exchange_rate'}
              className={`${fieldClass} font-mono-tabular`}
            />
          </Field>
        </div>
        <Field
          label="Description"
          help="The model reads this to decide when to use the tool, so say what it returns."
        >
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={fieldClass}
          />
        </Field>

        {kind === 'openrouter' ? (
          <>
            <Field
              label="Server tool"
              help="Runs on OpenRouter's side and may be billed separately."
            >
              <input
                type="text"
                value={serverType}
                onChange={(e) => setServerType(e.target.value)}
                className={`${fieldClass} font-mono-tabular`}
              />
            </Field>
            <Field
              label="Settings (JSON)"
              help='For web search, e.g. {"max_results": 5, "allowed_domains": ["example.org"]}'
            >
              <textarea
                rows={4}
                value={serverParams}
                onChange={(e) => setServerParams(e.target.value)}
                className={`${fieldClass} font-mono-tabular`}
              />
            </Field>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <Field label="Method">
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className={fieldClass}
                >
                  {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </Field>
              <Field
                label="URL"
                className="sm:col-span-3"
                help="Put parameters in the path as {{name}}. The rest go in the query, or in a JSON body for POST, PUT and PATCH."
              >
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://api.example.com/rates/{{currency}}"
                  className={fieldClass}
                />
              </Field>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Parameters the model fills in
              </div>
              {params.map((row, index) => (
                <div key={index} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <input
                    aria-label="Parameter name"
                    value={row.name}
                    onChange={(e) =>
                      setParams(patchRow(params, index, { name: e.target.value }))
                    }
                    placeholder="name"
                    className={`${fieldClass} sm:max-w-[150px] font-mono-tabular`}
                  />
                  <select
                    aria-label="Parameter type"
                    value={row.type}
                    onChange={(e) =>
                      setParams(patchRow(params, index, { type: e.target.value }))
                    }
                    className={`${fieldClass} sm:max-w-[110px]`}
                  >
                    {['string', 'number', 'integer', 'boolean', 'array', 'object'].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  <input
                    aria-label="Parameter description"
                    value={row.description}
                    onChange={(e) =>
                      setParams(patchRow(params, index, { description: e.target.value }))
                    }
                    placeholder="What it means"
                    className={fieldClass}
                  />
                  <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 shrink-0">
                    <input
                      type="checkbox"
                      checked={row.required}
                      onChange={(e) =>
                        setParams(patchRow(params, index, { required: e.target.checked }))
                      }
                      className="w-4 h-4 accent-indigo-700"
                    />
                    Required
                  </label>
                  <button
                    type="button"
                    aria-label="Remove parameter"
                    onClick={() => setParams(params.filter((_, i) => i !== index))}
                    className="p-2 text-slate-400 hover:text-rose-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setParams([
                    ...params,
                    { name: '', type: 'string', description: '', required: true, rest: {} },
                  ])
                }
              >
                <Plus className="w-3.5 h-3.5" /> Add parameter
              </Button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Headers
              </div>
              {headers.map((row, index) => (
                <div key={index} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <input
                    aria-label="Header name"
                    value={row.name}
                    onChange={(e) =>
                      setHeaders(patchRow(headers, index, { name: e.target.value }))
                    }
                    placeholder="Authorization"
                    className={`${fieldClass} sm:max-w-[200px]`}
                  />
                  <input
                    aria-label="Header value"
                    type={row.secret ? 'password' : 'text'}
                    autoComplete="new-password"
                    value={row.value}
                    onChange={(e) =>
                      setHeaders(patchRow(headers, index, { value: e.target.value }))
                    }
                    placeholder={
                      row.secret && tool?.secret_header_names.includes(row.name)
                        ? 'Saved; leave blank to keep'
                        : 'Value'
                    }
                    className={fieldClass}
                  />
                  <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 shrink-0">
                    <input
                      type="checkbox"
                      checked={row.secret}
                      onChange={(e) =>
                        setHeaders(patchRow(headers, index, { secret: e.target.checked }))
                      }
                      className="w-4 h-4 accent-indigo-700"
                    />
                    Secret
                  </label>
                  <button
                    type="button"
                    aria-label="Remove header"
                    onClick={() => setHeaders(headers.filter((_, i) => i !== index))}
                    className="p-2 text-slate-400 hover:text-rose-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setHeaders([...headers, { name: '', value: '', secret: true }])
                }
              >
                <Plus className="w-3.5 h-3.5" /> Add header
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
