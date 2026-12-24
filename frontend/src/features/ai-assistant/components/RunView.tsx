import React, { useEffect, useState } from 'react';
import { BookOpenCheck, CheckCircle2, Loader2, Square, XCircle } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { errorText } from '../hooks/useAssistant';
import { assistantService } from '../services/assistantService';
import { isLive, Run, RunStatus } from '../types';
import { ErrorNote } from './ui';

export const RUN_STATUS: Record<RunStatus, { label: string; className: string }> = {
  queued: { label: 'Starting', className: 'text-indigo-700 dark:text-indigo-400' },
  running: { label: 'Working', className: 'text-indigo-700 dark:text-indigo-400' },
  succeeded: { label: 'Done', className: 'text-emerald-700 dark:text-emerald-400' },
  failed: { label: 'Failed', className: 'text-rose-700 dark:text-rose-400' },
  cancelled: { label: 'Stopped', className: 'text-slate-500' },
};

const summarise = (args: Record<string, unknown>) =>
  Object.values(args)
    .filter((value) => typeof value === 'string' || typeof value === 'number')
    .join(', ');

interface RunViewProps {
  runId: string;
  onClose: () => void;
  onOpenPack: (id: string) => void;
}

export const RunView: React.FC<RunViewProps> = ({ runId, onClose, onOpenPack }) => {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let timer: number | undefined;
    let active = true;
    const load = async () => {
      let again = true;
      try {
        const next = await assistantService.getRun(runId);
        if (!active) return;
        setRun(next);
        setError(null);
        again = isLive(next);
      } catch (e) {
        if (active) setError(errorText(e));
      }
      if (active && again) timer = window.setTimeout(load, 2500);
    };
    load();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [runId, reload]);

  const retry = async () => {
    try {
      setRun(await assistantService.retryRun(runId));
      setReload((n) => n + 1);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const stop = async () => {
    try {
      setRun(await assistantService.cancelRun(runId));
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={run?.agent_name ?? 'Loading...'}
      maxWidthClass="md:max-w-3xl"
    >
      <div className="space-y-5">
        <ErrorNote message={error} />
        {run && (
          <>
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line">
                {run.task}
              </p>
              {(run.status === 'failed' || run.status === 'cancelled') && (
                <Button size="sm" variant="outline" onClick={retry}>
                  Retry
                </Button>
              )}
              {isLive(run) && (
                <Button size="sm" variant="outline" onClick={stop}>
                  <Square className="w-3 h-3" /> Stop
                </Button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className={`font-medium ${RUN_STATUS[run.status].className}`}>
                {RUN_STATUS[run.status].label}
              </span>
              {run.model && <span>{run.model}</span>}
              <span>
                {(run.prompt_tokens + run.completion_tokens).toLocaleString()} tokens
              </span>
              <span>${Number(run.cost_usd).toFixed(4)}</span>
            </div>

            <ErrorNote message={run.error || null} />
            {run.next_retry_at && (
              <p className="text-xs text-slate-500">
                Next attempt at {new Date(run.next_retry_at).toLocaleTimeString()}.
              </p>
            )}
            {run.study_packs.map((id) => (
              <Button key={id} onClick={() => onOpenPack(id)}>
                <BookOpenCheck className="w-4 h-4" /> Open the study pack
              </Button>
            ))}
            {run.output && (
              <div className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
                {run.output}
              </div>
            )}

            <div className="space-y-1">
              {run.steps.length > 0 && (
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Steps
                </h3>
              )}
              {run.steps.map((step) => (
                <details key={step.id} className="text-sm">
                  <summary className="cursor-pointer py-1.5 flex items-center gap-2 min-w-0">
                    {step.is_error ? (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <span className="shrink-0">{step.tool_name}</span>
                    <span className="truncate text-xs text-slate-500">
                      {summarise(step.arguments)}
                    </span>
                  </summary>
                  <pre className="max-h-60 overflow-auto rounded-xl bg-slate-100 dark:bg-slate-950 p-3 text-xs whitespace-pre-wrap break-words">
                    {step.result}
                  </pre>
                </details>
              ))}
              {isLive(run) && (
                <div className="flex items-center gap-2 py-1.5 text-sm text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Working. You can close this; it carries on in the background.
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
