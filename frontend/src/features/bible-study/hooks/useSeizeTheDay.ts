import { useCallback, useEffect, useState } from 'react';
import { seizeTheDayService } from '../services/seizeTheDayService';
import {
  DailyStudyCheck,
  MorningRoutineItem,
  RoutineRule,
  SeizeTheDaySettings,
  WeeklyStudySlot,
} from '../types';

export function useSeizeTheDay() {
  const [settings, setSettings] = useState<SeizeTheDaySettings | null>(null);
  const [morningRoutine, setMorningRoutine] = useState<MorningRoutineItem[]>([]);
  const [weeklySlots, setWeeklySlots] = useState<WeeklyStudySlot[]>([]);
  const [rules, setRules] = useState<RoutineRule[]>([]);
  const [checksMap, setChecksMap] = useState<Record<string, DailyStudyCheck>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reportError = useCallback((err: unknown, fallback: string) => {
    setError(err instanceof Error ? err.message : fallback);
  }, []);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await seizeTheDayService.fetchOverview();
      setSettings(data.settings);
      setMorningRoutine(data.morningRoutine);
      setWeeklySlots(data.weeklySlots);
      setRules(data.rules);
      const map: Record<string, DailyStudyCheck> = {};
      data.checks.forEach((c) => {
        map[c.date] = c;
      });
      setChecksMap(map);
    } catch (err) {
      reportError(err, 'Failed to load Seize the Day schedule.');
    } finally {
      setIsLoading(false);
    }
  }, [reportError]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const updateSettings = async (
    patch: Partial<Pick<
      SeizeTheDaySettings,
      'trackerTitle' | 'subtitle' | 'dailyGoal' | 'trackerStartDate' | 'trackerEndDate'
    >>
  ) => {
    const updated = await seizeTheDayService.updateSettings(patch);
    setSettings(updated);
  };

  const addRoutineItem = async (input: Omit<MorningRoutineItem, 'id'>) => {
    const created = await seizeTheDayService.createRoutineItem(input);
    setMorningRoutine((prev) =>
      [...prev, created].sort((a, b) => a.order - b.order)
    );
  };

  const updateRoutineItem = async (
    id: string,
    patch: Partial<Omit<MorningRoutineItem, 'id'>>
  ) => {
    const updated = await seizeTheDayService.updateRoutineItem(id, patch);
    setMorningRoutine((prev) =>
      prev
        .map((item) => (item.id === updated.id ? updated : item))
        .sort((a, b) => a.order - b.order)
    );
  };

  const deleteRoutineItem = async (id: string) => {
    const previous = morningRoutine;
    setMorningRoutine((prev) => prev.filter((item) => item.id !== id));
    try {
      await seizeTheDayService.deleteRoutineItem(id);
    } catch (err) {
      setMorningRoutine(previous);
      reportError(err, 'Failed to delete morning routine item.');
    }
  };

  const updateWeeklySlot = async (
    id: string,
    patch: Partial<Pick<
      WeeklyStudySlot,
      'timeRange' | 'shortLabel' | 'activity' | 'currentMaterial' | 'notes' | 'isAccent'
    >>
  ) => {
    const updated = await seizeTheDayService.updateWeeklySlot(id, patch);
    setWeeklySlots((prev) =>
      prev
        .map((slot) => (slot.id === updated.id ? updated : slot))
        .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
    );
  };

  const addRule = async (input: Omit<RoutineRule, 'id'>) => {
    const created = await seizeTheDayService.createRule(input);
    setRules((prev) => [...prev, created].sort((a, b) => a.order - b.order));
  };

  const updateRule = async (id: string, patch: Partial<Omit<RoutineRule, 'id'>>) => {
    const updated = await seizeTheDayService.updateRule(id, patch);
    setRules((prev) =>
      prev
        .map((rule) => (rule.id === updated.id ? updated : rule))
        .sort((a, b) => a.order - b.order)
    );
  };

  const deleteRule = async (id: string) => {
    const previous = rules;
    setRules((prev) => prev.filter((rule) => rule.id !== id));
    try {
      await seizeTheDayService.deleteRule(id);
    } catch (err) {
      setRules(previous);
      reportError(err, 'Failed to delete rule.');
    }
  };

  const toggleDailyCheck = (date: string) => {
    const prevRecord = checksMap[date];
    const nextCompleted = !(prevRecord?.completed ?? false);
    setChecksMap((prev) => ({
      ...prev,
      [date]: {
        id: prevRecord?.id || `temp-${date}`,
        date,
        completed: nextCompleted,
        activityOverride: prevRecord?.activityOverride || '',
        notes: prevRecord?.notes || '',
      },
    }));

    void seizeTheDayService
      .toggleDailyCheck(date)
      .then((serverRecord) => {
        setChecksMap((prev) => ({ ...prev, [date]: serverRecord }));
      })
      .catch((err) => {
        setChecksMap((prev) => {
          const next = { ...prev };
          if (prevRecord) next[date] = prevRecord;
          else delete next[date];
          return next;
        });
        reportError(err, 'Failed to update study tracker check.');
      });
  };

  const updateDailyCheck = async (
    date: string,
    patch: Partial<Pick<DailyStudyCheck, 'completed' | 'activityOverride' | 'notes'>>
  ) => {
    const serverRecord = await seizeTheDayService.updateDailyCheck(date, patch);
    setChecksMap((prev) => ({ ...prev, [date]: serverRecord }));
  };

  return {
    settings,
    morningRoutine,
    weeklySlots,
    rules,
    checksMap,
    isLoading,
    error,
    clearError: () => setError(null),
    refresh,
    updateSettings,
    addRoutineItem,
    updateRoutineItem,
    deleteRoutineItem,
    updateWeeklySlot,
    addRule,
    updateRule,
    deleteRule,
    toggleDailyCheck,
    updateDailyCheck,
  };
}
