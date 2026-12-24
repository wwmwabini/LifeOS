import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { errorText } from '../hooks/useAssistant';
import { assistantService } from '../services/assistantService';
import { Tool } from '../types';
import { ErrorNote, Field, fieldClass } from './ui';

const pretty = (text: string) => {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
};

export const ToolTester: React.FC<{ tool: Tool; onClose: () => void }> = ({
  tool,
  onClose,
}) => {
  const fields = Object.entries(tool.parameters.properties ?? {});
  const [values, setValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const args: Record<string, unknown> = {};
      for (const [name, spec] of fields) {
        const text = values[name]?.trim();
        if (!text) continue;
        if (!spec.type || spec.type === 'string') args[name] = text;
        else {
          try {
            args[name] = JSON.parse(text);
          } catch {
            throw new Error(`${name} must be a valid ${spec.type}.`);
          }
        }
      }
      setResult(pretty((await assistantService.testTool(tool.id, args)).result));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`Try ${tool.name}`} maxWidthClass="md:max-w-3xl">
      <div className="space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-300">{tool.description}</p>
        {fields.map(([name, spec]) => (
          <Field
            key={name}
            label={`${name}${tool.parameters.required?.includes(name) ? '' : ' (optional)'}`}
            help={spec.description}
          >
            {spec.enum ? (
              <select
                value={values[name] ?? ''}
                onChange={(e) => setValues({ ...values, [name]: e.target.value })}
                className={fieldClass}
              >
                <option value="">Not set</option>
                {spec.enum.map((choice) => (
                  <option key={choice}>{choice}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={values[name] ?? ''}
                onChange={(e) => setValues({ ...values, [name]: e.target.value })}
                placeholder={spec.type === 'array' || spec.type === 'object' ? 'JSON' : ''}
                className={fieldClass}
              />
            )}
          </Field>
        ))}
        <Button onClick={run} disabled={busy}>
          {busy ? 'Running...' : 'Run tool'}
        </Button>
        <ErrorNote message={error} />
        {result !== null && (
          <pre className="max-h-80 overflow-auto rounded-xl bg-slate-100 dark:bg-slate-950 p-4 text-xs whitespace-pre-wrap break-words">
            {result || '(empty response)'}
          </pre>
        )}
      </div>
    </Modal>
  );
};
