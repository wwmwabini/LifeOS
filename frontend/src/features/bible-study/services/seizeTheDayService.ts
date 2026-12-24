import { apiRequest } from '../../../services/api';
import {
  DailyStudyCheck,
  MorningRoutineItem,
  RoutineRule,
  SeizeTheDayData,
  SeizeTheDaySettings,
  WeeklyStudySlot,
} from '../types';

interface ApiSettings {
  id: string;
  tracker_title: string;
  subtitle: string;
  daily_goal: string;
  tracker_start_date: string;
  tracker_end_date: string;
  updated_at: string;
}

interface ApiMorningRoutineItem {
  id: string;
  time_range: string;
  title: string;
  details: string;
  is_highlighted: boolean;
  order: number;
}

interface ApiWeeklyStudySlot {
  id: string;
  day_of_week: number;
  day_name: string;
  time_range: string;
  short_label: string;
  activity: string;
  current_material: string;
  notes: string;
  is_accent: boolean;
}

interface ApiRoutineRule {
  id: string;
  title: string;
  description: string;
  order: number;
}

interface ApiDailyStudyCheck {
  id: string;
  date: string;
  completed: boolean;
  activity_override: string;
  notes: string;
}

interface ApiOverview {
  settings: ApiSettings;
  morning_routine: ApiMorningRoutineItem[];
  weekly_slots: ApiWeeklyStudySlot[];
  rules: ApiRoutineRule[];
  checks: ApiDailyStudyCheck[];
}

function mapSettings(item: ApiSettings): SeizeTheDaySettings {
  return {
    id: item.id,
    trackerTitle: item.tracker_title,
    subtitle: item.subtitle,
    dailyGoal: item.daily_goal,
    trackerStartDate: item.tracker_start_date,
    trackerEndDate: item.tracker_end_date,
    updatedAt: item.updated_at,
  };
}

function mapRoutineItem(item: ApiMorningRoutineItem): MorningRoutineItem {
  return {
    id: item.id,
    timeRange: item.time_range,
    title: item.title,
    details: item.details || '',
    isHighlighted: item.is_highlighted,
    order: item.order,
  };
}

function mapWeeklySlot(item: ApiWeeklyStudySlot): WeeklyStudySlot {
  return {
    id: item.id,
    dayOfWeek: item.day_of_week,
    dayName: item.day_name,
    timeRange: item.time_range,
    shortLabel: item.short_label,
    activity: item.activity,
    currentMaterial: item.current_material || '',
    notes: item.notes || '',
    isAccent: item.is_accent,
  };
}

function mapRule(item: ApiRoutineRule): RoutineRule {
  return {
    id: item.id,
    title: item.title,
    description: item.description || '',
    order: item.order,
  };
}

function mapCheck(item: ApiDailyStudyCheck): DailyStudyCheck {
  return {
    id: item.id,
    date: item.date,
    completed: item.completed,
    activityOverride: item.activity_override || '',
    notes: item.notes || '',
  };
}

export const seizeTheDayService = {
  async fetchOverview(): Promise<SeizeTheDayData> {
    const data = await apiRequest<ApiOverview>('/bible-study/seize-the-day/');
    return {
      settings: mapSettings(data.settings),
      morningRoutine: (data.morning_routine || []).map(mapRoutineItem),
      weeklySlots: (data.weekly_slots || []).map(mapWeeklySlot),
      rules: (data.rules || []).map(mapRule),
      checks: (data.checks || []).map(mapCheck),
    };
  },

  async updateSettings(
    patch: Partial<Pick<
      SeizeTheDaySettings,
      'trackerTitle' | 'subtitle' | 'dailyGoal' | 'trackerStartDate' | 'trackerEndDate'
    >>
  ): Promise<SeizeTheDaySettings> {
    const payload: Record<string, unknown> = {};
    if (patch.trackerTitle !== undefined) payload.tracker_title = patch.trackerTitle;
    if (patch.subtitle !== undefined) payload.subtitle = patch.subtitle;
    if (patch.dailyGoal !== undefined) payload.daily_goal = patch.dailyGoal;
    if (patch.trackerStartDate !== undefined) {
      payload.tracker_start_date = patch.trackerStartDate;
    }
    if (patch.trackerEndDate !== undefined) {
      payload.tracker_end_date = patch.trackerEndDate;
    }
    const data = await apiRequest<ApiSettings>(
      '/bible-study/seize-the-day/settings/',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return mapSettings(data);
  },

  async createRoutineItem(
    input: Omit<MorningRoutineItem, 'id'>
  ): Promise<MorningRoutineItem> {
    const data = await apiRequest<ApiMorningRoutineItem>(
      '/bible-study/seize-the-day/morning-routine/',
      {
        method: 'POST',
        body: JSON.stringify({
          time_range: input.timeRange,
          title: input.title,
          details: input.details,
          is_highlighted: input.isHighlighted,
          order: input.order,
        }),
      }
    );
    return mapRoutineItem(data);
  },

  async updateRoutineItem(
    id: string,
    patch: Partial<Omit<MorningRoutineItem, 'id'>>
  ): Promise<MorningRoutineItem> {
    const payload: Record<string, unknown> = {};
    if (patch.timeRange !== undefined) payload.time_range = patch.timeRange;
    if (patch.title !== undefined) payload.title = patch.title;
    if (patch.details !== undefined) payload.details = patch.details;
    if (patch.isHighlighted !== undefined) {
      payload.is_highlighted = patch.isHighlighted;
    }
    if (patch.order !== undefined) payload.order = patch.order;
    const data = await apiRequest<ApiMorningRoutineItem>(
      `/bible-study/seize-the-day/morning-routine/${id}/`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return mapRoutineItem(data);
  },

  async deleteRoutineItem(id: string): Promise<void> {
    await apiRequest<void>(
      `/bible-study/seize-the-day/morning-routine/${id}/`,
      { method: 'DELETE' }
    );
  },

  async updateWeeklySlot(
    id: string,
    patch: Partial<Pick<
      WeeklyStudySlot,
      'timeRange' | 'shortLabel' | 'activity' | 'currentMaterial' | 'notes' | 'isAccent'
    >>
  ): Promise<WeeklyStudySlot> {
    const payload: Record<string, unknown> = {};
    if (patch.timeRange !== undefined) payload.time_range = patch.timeRange;
    if (patch.shortLabel !== undefined) payload.short_label = patch.shortLabel;
    if (patch.activity !== undefined) payload.activity = patch.activity;
    if (patch.currentMaterial !== undefined) {
      payload.current_material = patch.currentMaterial;
    }
    if (patch.notes !== undefined) payload.notes = patch.notes;
    if (patch.isAccent !== undefined) payload.is_accent = patch.isAccent;
    const data = await apiRequest<ApiWeeklyStudySlot>(
      `/bible-study/seize-the-day/weekly-slots/${id}/`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return mapWeeklySlot(data);
  },

  async createRule(input: Omit<RoutineRule, 'id'>): Promise<RoutineRule> {
    const data = await apiRequest<ApiRoutineRule>(
      '/bible-study/seize-the-day/rules/',
      {
        method: 'POST',
        body: JSON.stringify({
          title: input.title,
          description: input.description,
          order: input.order,
        }),
      }
    );
    return mapRule(data);
  },

  async updateRule(
    id: string,
    patch: Partial<Omit<RoutineRule, 'id'>>
  ): Promise<RoutineRule> {
    const data = await apiRequest<ApiRoutineRule>(
      `/bible-study/seize-the-day/rules/${id}/`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
    return mapRule(data);
  },

  async deleteRule(id: string): Promise<void> {
    await apiRequest<void>(`/bible-study/seize-the-day/rules/${id}/`, {
      method: 'DELETE',
    });
  },

  async toggleDailyCheck(date: string): Promise<DailyStudyCheck> {
    const data = await apiRequest<ApiDailyStudyCheck>(
      '/bible-study/seize-the-day/tracker/toggle/',
      {
        method: 'POST',
        body: JSON.stringify({ date }),
      }
    );
    return mapCheck(data);
  },

  async updateDailyCheck(
    date: string,
    patch: Partial<Pick<DailyStudyCheck, 'completed' | 'activityOverride' | 'notes'>>
  ): Promise<DailyStudyCheck> {
    const payload: Record<string, unknown> = {};
    if (patch.completed !== undefined) payload.completed = patch.completed;
    if (patch.activityOverride !== undefined) {
      payload.activity_override = patch.activityOverride;
    }
    if (patch.notes !== undefined) payload.notes = patch.notes;
    const data = await apiRequest<ApiDailyStudyCheck>(
      `/bible-study/seize-the-day/tracker/${date}/`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return mapCheck(data);
  },
};
