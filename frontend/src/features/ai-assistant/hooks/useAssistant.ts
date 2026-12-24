import { useCallback, useEffect, useState } from 'react';
import { assistantService as api } from '../services/assistantService';
import {
  Agent,
  AssistantSettings,
  isLive,
  MemoryStore,
  OpenRouterModel,
  OptionSpec,
  RunSummary,
  StudyPack,
  Tool,
  ToolCategory,
} from '../types';

export interface AssistantData {
  settings: AssistantSettings;
  options: OptionSpec[];
  models: OpenRouterModel[];
  agents: Agent[];
  tools: Tool[];
  categories: ToolCategory[];
  memories: MemoryStore[];
  runs: RunSummary[];
  packs: StudyPack[];
}

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong.';

export function useAssistant() {
  const [data, setData] = useState<AssistantData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    // Settings first: on a first visit this call creates the starter data.
    const settings = await api.getSettings();
    const [options, agents, tools, categories, memories, runs, packs] =
      await Promise.all([
        api.getOptions(),
        api.getAgents(),
        api.getTools(),
        api.getCategories(),
        api.getMemories(),
        api.getRuns(),
        api.getPacks(),
      ]);
    setData((prev) => ({
      settings,
      options,
      agents,
      tools,
      categories,
      memories,
      runs,
      packs,
      models: prev?.models ?? [],
    }));
  }, []);

  useEffect(() => {
    refresh()
      .then(() => api.getModels())
      .then((models) => setData((prev) => prev && { ...prev, models }))
      .catch((e) => setError(errorText(e)));
  }, [refresh]);

  // Follow live runs so finished study packs appear without a reload.
  const hasLiveRun = data?.runs.some(isLive) ?? false;
  useEffect(() => {
    if (!hasLiveRun) return;
    const timer = window.setInterval(async () => {
      try {
        const runs = await api.getRuns();
        const packs = runs.some(isLive) ? null : await api.getPacks();
        setData((prev) => prev && { ...prev, runs, packs: packs ?? prev.packs });
      } catch {
        // Keep polling; a brief network failure is not worth interrupting for.
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [hasLiveRun]);

  /** Run a change, reload everything, and report failure as a banner. */
  const perform = useCallback(
    async (change: () => Promise<unknown>): Promise<boolean> => {
      setError(null);
      try {
        await change();
        await refresh();
        return true;
      } catch (e) {
        setError(errorText(e));
        return false;
      }
    },
    [refresh]
  );

  return { data, error, clearError: () => setError(null), perform, refresh };
}

export type Perform = ReturnType<typeof useAssistant>['perform'];
