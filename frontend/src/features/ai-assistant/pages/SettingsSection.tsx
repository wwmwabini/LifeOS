import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { ApplicationLayout } from '../../../layouts/ApplicationLayout';
import { ModelField } from '../components/ModelField';
import { fromDraft, OptionsForm, toDraft } from '../components/OptionsForm';
import { SecretInput } from '../components/SecretInput';
import { Check, ErrorNote, Field, fieldClass } from '../components/ui';
import { AssistantData, errorText, Perform } from '../hooks/useAssistant';
import { assistantService } from '../services/assistantService';

export const SettingsSection: React.FC<{ data: AssistantData; perform: Perform }> = ({
  data,
  perform,
}) => {
  const { settings } = data;
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [model, setModel] = useState(settings.default_model);
  const [memory, setMemory] = useState(settings.default_memory ?? '');
  const [email, setEmail] = useState(settings.notification_email);
  const [events, setEvents] = useState(settings.email_events);
  const [draft, setDraft] = useState(() => toDraft(data.options, settings.default_options));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const attempt = async (action: () => Promise<string | null>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      setNotice(await action());
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    attempt(async () => {
      const options = fromDraft(data.options, draft);
      const saved = await perform(() =>
        assistantService.saveSettings({
          default_model: model.trim(),
          default_memory: memory || null,
          default_options: options,
          notification_email: email.trim(),
          email_events: events,
          ...(apiKey === null ? {} : { openrouter_api_key: apiKey }),
        })
      );
      if (!saved) return null;
      setApiKey(null);
      return 'Settings saved.';
    });

  const check = () =>
    attempt(async () => {
      const info = await assistantService.checkKey(apiKey ?? '');
      const left =
        info.limit_remaining === null
          ? 'no spending limit on this key'
          : `$${info.limit_remaining.toFixed(2)} left on this key`;
      return `The key works: $${(info.usage ?? 0).toFixed(2)} used, ${left}.`;
    });

  return (
    <ApplicationLayout
      title="Settings"
      subtitle="Defaults for every agent. Any agent can override them."
    >
      <Card className="p-5 space-y-5">
        <Field label="OpenRouter key" help="Stored encrypted and never shown again.">
          <SecretInput
            hint={settings.openrouter_api_key}
            value={apiKey}
            onChange={setApiKey}
            placeholder="sk-or-v1-..."
          />
        </Field>
        <Button
          size="sm"
          variant="outline"
          onClick={check}
          disabled={busy || (!apiKey && !settings.openrouter_api_key)}
        >
          Check key
        </Button>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ModelField
            label="Default model"
            value={model}
            onChange={setModel}
            models={data.models}
          />
          <Field label="Default memory">
            <select
              value={memory}
              onChange={(e) => setMemory(e.target.value)}
              className={fieldClass}
            >
              <option value="">None</option>
              {data.memories.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="space-y-2">
          <Field label="Send emails to" help="Leave blank to use your account email.">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={fieldClass}
            />
          </Field>
          {[
            ['pack_ready', 'Study material is ready'],
            ['run_failed', 'A task failed after every retry'],
            ['run_retrying', 'A task is being retried'],
          ].map(([key, label]) => (
            <Check
              key={key}
              label={label}
              checked={events.includes(key)}
              onChange={(on) =>
                setEvents(on ? [...events, key] : events.filter((e) => e !== key))
              }
            />
          ))}
        </div>
        <OptionsForm
          specs={data.options}
          draft={draft}
          onChange={setDraft}
          model={data.models.find((m) => m.id === model.trim())}
        />
        <ErrorNote message={error} />
        {notice && (
          <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
            {notice}
          </p>
        )}
        <Button onClick={save} disabled={busy || !model.trim()}>
          Save settings
        </Button>
      </Card>
    </ApplicationLayout>
  );
};
