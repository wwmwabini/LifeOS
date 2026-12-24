import React, { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useSeizeTheDay } from '../hooks/useSeizeTheDay';
import {
  DailyStudyCheck,
  MorningRoutineItem,
  RoutineRule,
  TimetableEntry,
  WeeklyStudySlot,
} from '../types';
import { TimetablePage } from './TimetablePage';

interface SeizeTheDayPageProps {
  timetable: TimetableEntry[];
  onAddEntry: (entry: Omit<TimetableEntry, 'id'>) => void;
  onUpdateEntry: (id: string, patch: Partial<TimetableEntry>) => void;
  onDeleteEntry: (id: string) => void;
  onAddPrepQuestion: (timetableId: string, questionText: string) => void;
  onRemovePrepQuestion: (timetableId: string, prepQuestionId: string) => void;
  onStartStudyFromTimetable: (entry: TimetableEntry) => void;
}

type ActiveTab = 'schedule' | 'tracker' | 'prep';
type TrackerView = 'month' | 'all';

const WEEKDAYS_HEADER = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseISODate(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatShortMonthDay(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatFullRangeDate(str: string): string {
  const d = parseISODate(str);
  return d
    .toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
    .toUpperCase();
}

interface MonthGrid {
  key: string;
  label: string;
  rangeLabel: string;
  daysInRange: number;
  cells: Array<Date | null>;
}

function buildMonthGrids(startStr: string, endStr: string): MonthGrid[] {
  if (!startStr || !endStr) return [];
  const start = parseISODate(startStr);
  const end = parseISODate(endStr);
  if (end < start) return [];

  const grids: MonthGrid[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const limit = new Date(end.getFullYear(), end.getMonth(), 1);

  while (cursor <= limit) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);

    const activeStart = monthStart < start ? start : monthStart;
    const activeEnd = monthEnd > end ? end : monthEnd;

    // Monday-based column offset (0=Mon..6=Sun)
    const firstWeekday = (activeStart.getDay() + 6) % 7;
    const cells: Array<Date | null> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }

    let daysInRange = 0;
    const dayIter = new Date(activeStart);
    while (dayIter <= activeEnd) {
      cells.push(new Date(dayIter));
      daysInRange += 1;
      dayIter.setDate(dayIter.getDate() + 1);
    }

    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    grids.push({
      key: `${year}-${String(month + 1).padStart(2, '0')}`,
      label: monthStart.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      }),
      rangeLabel: `${formatShortMonthDay(activeStart)} – ${formatShortMonthDay(
        activeEnd
      )} • ${daysInRange} Day${daysInRange === 1 ? '' : 's'}`,
      daysInRange,
      cells,
    });

    cursor.setMonth(cursor.getMonth() + 1);
  }

  return grids;
}

export const SeizeTheDayPage: React.FC<SeizeTheDayPageProps> = (prepProps) => {
  const {
    settings,
    morningRoutine,
    weeklySlots,
    rules,
    checksMap,
    isLoading,
    error,
    clearError,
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
  } = useSeizeTheDay();

  const todayISO = useMemo(() => toISODate(new Date()), []);
  const currentMonthKey = todayISO.slice(0, 7);

  const [tab, setTab] = useState<ActiveTab>('schedule');
  const [trackerView, setTrackerView] = useState<TrackerView>('month');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(currentMonthKey);

  // Edit modals state
  const [editingRoutine, setEditingRoutine] = useState<
    MorningRoutineItem | 'new' | null
  >(null);
  const [routineForm, setRoutineForm] = useState({
    timeRange: '',
    title: '',
    details: '',
    isHighlighted: false,
  });

  const [editingSlot, setEditingSlot] = useState<WeeklyStudySlot | null>(null);
  const [slotForm, setSlotForm] = useState({
    timeRange: '',
    shortLabel: '',
    activity: '',
    currentMaterial: '',
    notes: '',
  });

  const [editingRule, setEditingRule] = useState<RoutineRule | 'new' | null>(null);
  const [ruleForm, setRuleForm] = useState({ title: '', description: '' });

  const [isEditingSettings, setIsEditingSettings] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    trackerTitle: '',
    subtitle: '',
    dailyGoal: '',
    trackerStartDate: '',
    trackerEndDate: '',
  });

  const [editingDay, setEditingDay] = useState<{
    iso: string;
    weekdayLabel: string;
    defaultLabel: string;
    existing?: DailyStudyCheck;
  } | null>(null);
  const [dayForm, setDayForm] = useState({
    completed: false,
    activityOverride: '',
    notes: '',
  });

  const slotByDay = useMemo(() => {
    const map: Record<number, WeeklyStudySlot> = {};
    weeklySlots.forEach((slot) => {
      map[slot.dayOfWeek] = slot;
    });
    return map;
  }, [weeklySlots]);

  const monthGrids = useMemo(() => {
    if (!settings) return [];
    return buildMonthGrids(settings.trackerStartDate, settings.trackerEndDate);
  }, [settings]);

  const activeMonthKey = useMemo(() => {
    if (monthGrids.some((m) => m.key === selectedMonthKey)) {
      return selectedMonthKey;
    }
    if (monthGrids.some((m) => m.key === currentMonthKey)) {
      return currentMonthKey;
    }
    return monthGrids[0]?.key || currentMonthKey;
  }, [monthGrids, selectedMonthKey, currentMonthKey]);

  const visibleGrids = useMemo(() => {
    if (trackerView === 'all') return monthGrids;
    return monthGrids.filter((m) => m.key === activeMonthKey);
  }, [monthGrids, trackerView, activeMonthKey]);

  const trackerStats = useMemo(() => {
    if (!settings) return { totalDays: 0, completedDays: 0, percent: 0 };
    const start = settings.trackerStartDate;
    const end = settings.trackerEndDate;
    const totalDays = monthGrids.reduce((sum, g) => sum + g.daysInRange, 0);
    const completedDays = Object.values(checksMap).filter(
      (c) => c.completed && c.date >= start && c.date <= end
    ).length;
    const percent = totalDays > 0 ? Math.round((completedDays / totalDays) * 100) : 0;
    return { totalDays, completedDays, percent };
  }, [settings, monthGrids, checksMap]);

  const openRoutineModal = (item: MorningRoutineItem | 'new') => {
    setEditingRoutine(item);
    if (item === 'new') {
      setRoutineForm({
        timeRange: '',
        title: '',
        details: '',
        isHighlighted: false,
      });
    } else {
      setRoutineForm({
        timeRange: item.timeRange,
        title: item.title,
        details: item.details,
        isHighlighted: item.isHighlighted,
      });
    }
  };

  const handleSaveRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineForm.timeRange.trim() || !routineForm.title.trim()) return;
    if (editingRoutine === 'new') {
      await addRoutineItem({
        ...routineForm,
        order: morningRoutine.length,
      });
    } else if (editingRoutine) {
      await updateRoutineItem(editingRoutine.id, routineForm);
    }
    setEditingRoutine(null);
  };

  const openSlotModal = (slot: WeeklyStudySlot) => {
    setEditingSlot(slot);
    setSlotForm({
      timeRange: slot.timeRange,
      shortLabel: slot.shortLabel,
      activity: slot.activity,
      currentMaterial: slot.currentMaterial,
      notes: slot.notes,
    });
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlot) return;
    await updateWeeklySlot(editingSlot.id, slotForm);
    setEditingSlot(null);
  };

  const openRuleModal = (rule: RoutineRule | 'new') => {
    setEditingRule(rule);
    if (rule === 'new') {
      setRuleForm({ title: '', description: '' });
    } else {
      setRuleForm({ title: rule.title, description: rule.description });
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleForm.title.trim()) return;
    if (editingRule === 'new') {
      await addRule({ ...ruleForm, order: rules.length });
    } else if (editingRule) {
      await updateRule(editingRule.id, ruleForm);
    }
    setEditingRule(null);
  };

  const openSettingsModal = () => {
    if (!settings) return;
    setSettingsForm({
      trackerTitle: settings.trackerTitle,
      subtitle: settings.subtitle,
      dailyGoal: settings.dailyGoal,
      trackerStartDate: settings.trackerStartDate,
      trackerEndDate: settings.trackerEndDate,
    });
    setIsEditingSettings(true);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings(settingsForm);
    setIsEditingSettings(false);
  };

  const openDayModal = (day: Date) => {
    const iso = toISODate(day);
    const pyWeekday = (day.getDay() + 6) % 7;
    const slot = slotByDay[pyWeekday];
    const existing = checksMap[iso];
    setEditingDay({
      iso,
      weekdayLabel: day.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
      defaultLabel: slot?.activity || slot?.shortLabel || 'Bible study',
      existing,
    });
    setDayForm({
      completed: existing?.completed ?? false,
      activityOverride: existing?.activityOverride || '',
      notes: existing?.notes || '',
    });
  };

  const handleSaveDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDay) return;
    await updateDailyCheck(editingDay.iso, dayForm);
    setEditingDay(null);
  };

  if (isLoading && !settings) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-[#1e334d] dark:text-indigo-400" />
        <span className="text-sm">Loading Seize the Day...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* PDF-inspired Masthead */}
      <header className="pb-4 border-b-[3px] border-[#1e334d] dark:border-indigo-400/70 flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-5">
          <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#1e334d] dark:text-slate-100">
            {settings?.trackerTitle || 'Seize the Day'}
          </h1>
          <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#b45b18] dark:text-amber-400">
            {settings?.subtitle || 'Personal Morning Routine & Study Schedule'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openSettingsModal}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Customize Header & Dates</span>
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={clearError}
            className="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/40"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Section Tabs */}
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto max-w-full">
        {(
          [
            { id: 'schedule', label: 'Schedule & Rules' },
            {
              id: 'tracker',
              label: `Study Tracker (${trackerStats.completedDays}/${trackerStats.totalDays})`,
            },
            {
              id: 'prep',
              label: `Upcoming Prep (${prepProps.timetable.filter((t) => !t.completed).length})`,
            },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'bg-[#1e334d] text-white dark:bg-indigo-600 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SCHEDULE & RULES (PDF Page 1) */}
      {tab === 'schedule' && (
        <div className="space-y-8">
          {/* Morning Routine */}
          <section className="space-y-2.5">
            <div className="flex items-end justify-between gap-3">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1e334d] dark:text-slate-100">
                Morning Routine
              </h2>
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
                  Routine for Monday to Saturday
                </span>
                <button
                  type="button"
                  onClick={() => openRoutineModal('new')}
                  className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Block</span>
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#1e334d] dark:bg-slate-800 text-white text-[11px] font-bold tracking-[0.08em] uppercase">
                      <th className="px-4 py-2.5 w-36 sm:w-44">Time</th>
                      <th className="px-4 py-2.5">Activity</th>
                      <th className="px-4 py-2.5 w-20 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {morningRoutine.map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-4 py-3 font-mono-tabular font-semibold text-[#1e334d] dark:text-slate-200 align-top whitespace-nowrap text-xs sm:text-sm">
                          {item.timeRange}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div
                            className={`text-slate-900 dark:text-slate-100 ${
                              item.isHighlighted || item.details
                                ? 'font-bold'
                                : 'font-normal'
                            }`}
                          >
                            {item.title}
                          </div>
                          {item.details && (
                            <p className="mt-1.5 pl-3 border-l-2 border-[#b45b18] dark:border-amber-500 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                              <span className="font-semibold text-[#b45b18] dark:text-amber-400">
                                Activities:{' '}
                              </span>
                              {item.details}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openRoutineModal(item)}
                            aria-label={`Edit ${item.title}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteRoutineItem(item.id)}
                            aria-label={`Delete ${item.title}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* The Timetable (Weekly Study Allocation) */}
          <section className="space-y-2.5">
            <div className="flex items-end justify-between gap-3">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1e334d] dark:text-slate-100">
                The Timetable
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Weekly Study Allocation — click any day to edit book or time
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#1e334d] dark:bg-slate-800 text-white text-[11px] font-bold tracking-[0.08em] uppercase">
                      <th className="px-4 py-2.5 w-28 sm:w-32">Day</th>
                      <th className="px-4 py-2.5 w-36 sm:w-40">Time</th>
                      <th className="px-4 py-2.5">Activity & Current Material</th>
                      <th className="px-4 py-2.5 w-16 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {weeklySlots.map((slot) => (
                      <tr
                        key={slot.id}
                        onClick={() => openSlotModal(slot)}
                        className={`cursor-pointer transition-colors ${
                          slot.isAccent
                            ? 'bg-[#fef6e6] hover:bg-[#fcf0d6] dark:bg-amber-950/30 dark:hover:bg-amber-950/45'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td
                          className={`px-4 py-3 font-bold whitespace-nowrap ${
                            slot.isAccent
                              ? 'text-[#b45b18] dark:text-amber-400'
                              : 'text-[#1e334d] dark:text-slate-200'
                          }`}
                        >
                          {slot.dayName}
                        </td>
                        <td className="px-4 py-3 font-mono-tabular font-semibold text-[#1e334d] dark:text-slate-200 whitespace-nowrap text-xs sm:text-sm">
                          {slot.timeRange}
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-900 dark:text-slate-100">
                            {slot.activity}
                          </div>
                          {slot.currentMaterial && (
                            <div className="text-xs font-medium text-[#b45b18] dark:text-amber-400 mt-0.5">
                              Currently: {slot.currentMaterial}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openSlotModal(slot);
                            }}
                            aria-label={`Edit ${slot.dayName}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Rules of the Game */}
          <section className="space-y-2.5">
            <div className="flex items-end justify-between gap-3">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1e334d] dark:text-slate-100">
                Rules of the Game
              </h2>
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
                  Non-Negotiable Habits
                </span>
                <button
                  type="button"
                  onClick={() => openRuleModal('new')}
                  className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Rule</span>
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 border-l-4 border-l-[#b45b18] dark:border-l-amber-500 bg-slate-50/70 dark:bg-slate-900 p-5">
              <ol className="space-y-3 text-sm text-slate-800 dark:text-slate-200">
                {rules.map((rule, idx) => (
                  <li
                    key={rule.id}
                    className="flex items-start justify-between gap-3 group"
                  >
                    <div className="flex items-baseline gap-2.5 leading-relaxed">
                      <span className="font-bold text-[#1e334d] dark:text-slate-100 tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <div>
                        <span className="font-bold text-[#1e334d] dark:text-slate-100">
                          {rule.title}
                        </span>
                        {rule.description && (
                          <span className="text-slate-600 dark:text-slate-300">
                            {' '}– {rule.description}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0 opacity-70 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => openRuleModal(rule)}
                        aria-label={`Edit rule ${idx + 1}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteRule(rule.id)}
                        aria-label={`Delete rule ${idx + 1}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: STUDY TRACKER (PDF Pages 2–5) */}
      {tab === 'tracker' && settings && (
        <div className="space-y-6">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold tracking-[0.08em] uppercase text-[#b45b18] dark:text-amber-400">
                {formatFullRangeDate(settings.trackerStartDate)} –{' '}
                {formatFullRangeDate(settings.trackerEndDate)}
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                <span className="font-bold text-[#1e334d] dark:text-slate-100">
                  Daily Goal:{' '}
                </span>
                {settings.dailyGoal}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Total Days
                </div>
                <div className="font-mono-tabular text-xl font-bold text-[#1e334d] dark:text-slate-100">
                  {trackerStats.completedDays} / {trackerStats.totalDays}{' '}
                  <span className="text-xs font-medium text-[#b45b18] dark:text-amber-400">
                    ({trackerStats.percent}%)
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
                <button
                  type="button"
                  onClick={() => setTrackerView('month')}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium ${
                    trackerView === 'month'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Single Month
                </button>
                <button
                  type="button"
                  onClick={() => setTrackerView('all')}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium ${
                    trackerView === 'all'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  All Months ({monthGrids.length})
                </button>
              </div>

              {trackerView === 'month' && monthGrids.length > 0 && (
                <select
                  value={activeMonthKey}
                  onChange={(e) => setSelectedMonthKey(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100"
                >
                  {monthGrids.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {monthGrids.some((m) => m.key === currentMonthKey) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMonthKey(currentMonthKey);
                  setTrackerView('month');
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Jump to Today
              </button>
            )}
          </div>

          <div className="space-y-6">
            {visibleGrids.map((grid) => (
              <section key={grid.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-serif text-lg font-bold text-[#1e334d] dark:text-slate-100">
                    {grid.label}
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    ({grid.rangeLabel})
                  </span>
                </div>

                <div className="rounded-lg border border-slate-300 dark:border-slate-700 overflow-x-auto bg-white dark:bg-slate-900">
                  <div className="min-w-[640px]">
                    <div className="grid grid-cols-7">
                      {WEEKDAYS_HEADER.map((label, idx) => (
                        <div
                          key={label}
                          className={`px-2 py-2 text-center text-[11px] font-bold tracking-[0.08em] text-white ${
                            idx === 6
                              ? 'bg-[#a95212] dark:bg-amber-700'
                              : 'bg-[#1e334d] dark:bg-slate-800'
                          }`}
                        >
                          {label}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7">
                      {grid.cells.map((day, idx) => {
                        const isSunday = idx % 7 === 6;
                        if (!day) {
                          return (
                            <div
                              key={`empty-${grid.key}-${idx}`}
                              className="min-h-[64px] border-t border-r last:border-r-0 border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/60"
                            />
                          );
                        }

                        const iso = toISODate(day);
                        const pyWeekday = (day.getDay() + 6) % 7;
                        const slot = slotByDay[pyWeekday];
                        const record = checksMap[iso];
                        const isDone = Boolean(record?.completed);
                        const isToday = iso === todayISO;
                        const displayLabel =
                          record?.activityOverride || slot?.shortLabel || '';

                        return (
                          <div
                            key={iso}
                            className={`min-h-[64px] p-2 border-t border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-colors ${
                              isSunday
                                ? 'bg-[#fef6e6] dark:bg-amber-950/25 border-r-0'
                                : 'bg-white dark:bg-slate-900'
                            } ${
                              isToday
                                ? 'ring-2 ring-inset ring-indigo-600 dark:ring-indigo-400'
                                : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-1">
                              <button
                                type="button"
                                onClick={() => openDayModal(day)}
                                className={`text-xs font-bold tabular-nums leading-none ${
                                  isSunday
                                    ? 'text-[#b45b18] dark:text-amber-400'
                                    : 'text-[#1e334d] dark:text-slate-100'
                                } hover:underline`}
                              >
                                {day.getDate()}
                              </button>

                              <button
                                type="button"
                                onClick={() => toggleDailyCheck(iso)}
                                aria-label={`Mark ${iso} as ${isDone ? 'incomplete' : 'complete'}`}
                                aria-pressed={isDone}
                                className={`w-4 h-4 rounded-[3px] border flex items-center justify-center transition-colors ${
                                  isDone
                                    ? isSunday
                                      ? 'bg-[#b45b18] border-[#b45b18] text-white'
                                      : 'bg-[#1e334d] border-[#1e334d] text-white dark:bg-indigo-500 dark:border-indigo-500'
                                    : isSunday
                                    ? 'border-[#d49663] hover:border-[#b45b18] bg-white/70 dark:bg-slate-900'
                                    : 'border-slate-400 hover:border-[#1e334d] bg-white dark:bg-slate-900'
                                }`}
                              >
                                {isDone && <Check className="w-3 h-3 stroke-[3]" />}
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => openDayModal(day)}
                              className={`text-left text-[11px] leading-tight mt-1 truncate ${
                                record?.activityOverride
                                  ? 'font-semibold text-indigo-700 dark:text-indigo-400'
                                  : isSunday
                                  ? 'text-[#b45b18] dark:text-amber-300'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                              title={displayLabel}
                            >
                              {displayLabel}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: UPCOMING PASSAGE PREP (existing TimetablePage) */}
      {tab === 'prep' && <TimetablePage {...prepProps} />}

      {/* MODAL: Morning Routine Item */}
      {editingRoutine && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveRoutine}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold text-[#1e334d] dark:text-slate-100">
                {editingRoutine === 'new' ? 'Add Routine Block' : 'Edit Routine Block'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingRoutine(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Time range
              </label>
              <input
                type="text"
                required
                value={routineForm.timeRange}
                onChange={(e) =>
                  setRoutineForm((p) => ({ ...p, timeRange: e.target.value }))
                }
                placeholder="e.g. 4:30–4:40 AM"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Activity
              </label>
              <input
                type="text"
                required
                value={routineForm.title}
                onChange={(e) =>
                  setRoutineForm((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="e.g. Wake up, freshen up and prayer"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Details / sub-activities (optional)
              </label>
              <textarea
                rows={3}
                value={routineForm.details}
                onChange={(e) =>
                  setRoutineForm((p) => ({ ...p, details: e.target.value }))
                }
                placeholder="Drink water • Splash cold water • Make bed • Pray"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={routineForm.isHighlighted}
                onChange={(e) =>
                  setRoutineForm((p) => ({ ...p, isHighlighted: e.target.checked }))
                }
                className="rounded border-slate-300"
              />
              <span>Highlight row in bold</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingRoutine(null)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#1e334d] dark:bg-indigo-600 text-white text-xs font-medium"
              >
                Save Block
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Weekly Slot */}
      {editingSlot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveSlot}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold text-[#1e334d] dark:text-slate-100">
                Edit {editingSlot.dayName} Study Slot
              </h3>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Time
                </label>
                <input
                  type="text"
                  required
                  value={slotForm.timeRange}
                  onChange={(e) =>
                    setSlotForm((p) => ({ ...p, timeRange: e.target.value }))
                  }
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Calendar label
                </label>
                <input
                  type="text"
                  required
                  value={slotForm.shortLabel}
                  onChange={(e) =>
                    setSlotForm((p) => ({ ...p, shortLabel: e.target.value }))
                  }
                  placeholder="e.g. Chapter"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Activity description
              </label>
              <input
                type="text"
                required
                value={slotForm.activity}
                onChange={(e) =>
                  setSlotForm((p) => ({ ...p, activity: e.target.value }))
                }
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Current book / publication
              </label>
              <input
                type="text"
                value={slotForm.currentMaterial}
                onChange={(e) =>
                  setSlotForm((p) => ({ ...p, currentMaterial: e.target.value }))
                }
                placeholder="e.g. Psalms, or Enjoy Life Forever Lesson 12"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Notes (optional)
              </label>
              <textarea
                rows={2}
                value={slotForm.notes}
                onChange={(e) =>
                  setSlotForm((p) => ({ ...p, notes: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#1e334d] dark:bg-indigo-600 text-white text-xs font-medium"
              >
                Save Day
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Rule */}
      {editingRule && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveRule}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold text-[#1e334d] dark:text-slate-100">
                {editingRule === 'new' ? 'Add Habit Rule' : 'Edit Habit Rule'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingRule(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Rule headline
              </label>
              <input
                type="text"
                required
                value={ruleForm.title}
                onChange={(e) =>
                  setRuleForm((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="e.g. Get out of bed"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Explanation (optional)
              </label>
              <textarea
                rows={3}
                value={ruleForm.description}
                onChange={(e) =>
                  setRuleForm((p) => ({ ...p, description: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingRule(null)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#1e334d] dark:bg-indigo-600 text-white text-xs font-medium"
              >
                Save Rule
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Header & Tracker Date Range Settings */}
      {isEditingSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveSettings}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold text-[#1e334d] dark:text-slate-100">
                Customize Schedule & Tracker
              </h3>
              <button
                type="button"
                onClick={() => setIsEditingSettings(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Title
              </label>
              <input
                type="text"
                required
                value={settingsForm.trackerTitle}
                onChange={(e) =>
                  setSettingsForm((p) => ({ ...p, trackerTitle: e.target.value }))
                }
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Subtitle
              </label>
              <input
                type="text"
                value={settingsForm.subtitle}
                onChange={(e) =>
                  setSettingsForm((p) => ({ ...p, subtitle: e.target.value }))
                }
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Daily goal
              </label>
              <input
                type="text"
                value={settingsForm.dailyGoal}
                onChange={(e) =>
                  setSettingsForm((p) => ({ ...p, dailyGoal: e.target.value }))
                }
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Tracker start date
                </label>
                <input
                  type="date"
                  required
                  value={settingsForm.trackerStartDate}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      trackerStartDate: e.target.value,
                    }))
                  }
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Tracker end date
                </label>
                <input
                  type="date"
                  required
                  value={settingsForm.trackerEndDate}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      trackerEndDate: e.target.value,
                    }))
                  }
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditingSettings(false)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#1e334d] dark:bg-indigo-600 text-white text-xs font-medium"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Daily Study Cell Override */}
      {editingDay && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveDay}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#1e334d] dark:text-slate-100">
                  {editingDay.weekdayLabel}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Default: {editingDay.defaultLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingDay(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={dayForm.completed}
                onChange={(e) =>
                  setDayForm((p) => ({ ...p, completed: e.target.checked }))
                }
                className="rounded border-slate-300"
              />
              <span>Completed study session</span>
            </label>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Override label / book read this day (optional)
              </label>
              <input
                type="text"
                value={dayForm.activityOverride}
                onChange={(e) =>
                  setDayForm((p) => ({
                    ...p,
                    activityOverride: e.target.value,
                  }))
                }
                placeholder="e.g. Isaiah 40–42"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Quick note (optional)
              </label>
              <textarea
                rows={3}
                value={dayForm.notes}
                onChange={(e) =>
                  setDayForm((p) => ({ ...p, notes: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingDay(null)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#1e334d] dark:bg-indigo-600 text-white text-xs font-medium"
              >
                Save Day
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
