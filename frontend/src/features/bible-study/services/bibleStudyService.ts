import { apiRequest } from '../../../services/api';
import {
  BibleBook,
  BookCategory,
  PrepQuestion,
  PreStudyQuestionAnswer,
  QuestionStatus,
  ReadingProgressMap,
  ReadingRound,
  StudyQuestion,
  StudySession,
  StudyTopic,
  StudyTopicStatus,
  Testament,
  TimetableEntry,
} from '../types';

interface ApiBibleBook {
  id: string;
  order: number;
  name: string;
  short_name: string;
  chapters: number;
  testament: Testament;
  category: BookCategory;
}

interface ApiReadingRound {
  id: string;
  round_number: number;
  started_at: string;
  completed_at: string | null;
  is_active: boolean;
  chapters_completed: number;
  total_chapters: number;
  duration_days: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

interface ApiPrepQuestion {
  id: string;
  question: string;
  resolved: boolean;
  order: number;
  created_at: string;
}

interface ApiTimetableEntry {
  id: string;
  scheduled_date: string;
  passage: string;
  book_id: string;
  chapters_planned: number[];
  topic_title: string;
  prep_notes: string;
  prep_questions: ApiPrepQuestion[];
  completed: boolean;
  linked_study_id: string | null;
  created_at: string;
  updated_at: string;
}

interface ApiStudySession {
  id: string;
  date: string;
  passage: string;
  book_id: string;
  chapters_covered: number[];
  duration_minutes: number | null;
  timetable_id: string | null;
  about_jehovah: string;
  bible_message: string;
  personal_application: string;
  helping_others: string;
  pre_study_responses: PreStudyQuestionAnswer[];
  notes: string;
  created_at: string;
  updated_at: string;
}

interface ApiStudyQuestion {
  id: string;
  question: string;
  reference: string;
  book_id: string;
  topic: string;
  linked_study_id: string | null;
  status: QuestionStatus;
  answer_notes: string;
  source_notes: string;
  answered_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ApiStudyTopic {
  id: string;
  title: string;
  category: string;
  key_scriptures: string;
  status: StudyTopicStatus;
  summary: string;
  reasoning: string;
  guiding_questions: string[];
  created_at: string;
  updated_at: string;
}

interface ApiDashboardResponse {
  books: ApiBibleBook[];
  active_round: ApiReadingRound;
  rounds: ApiReadingRound[];
  studies: ApiStudySession[];
  topics: ApiStudyTopic[];
  questions: ApiStudyQuestion[];
  timetable: ApiTimetableEntry[];
  progress: ReadingProgressMap;
}

interface ApiCompleteRoundResponse {
  completed_round: ApiReadingRound;
  active_round: ApiReadingRound;
  rounds: ApiReadingRound[];
  progress: ReadingProgressMap;
}

interface ApiExportResponse extends ApiDashboardResponse {
  exported_at: string;
  schema_version: number;
}

interface ApiProgressUpdateResponse {
  book_id: string;
  chapters: number[];
  chapters_completed: number;
}

export interface BibleStudyDashboard {
  books: BibleBook[];
  activeRound: ReadingRound;
  rounds: ReadingRound[];
  studies: StudySession[];
  topics: StudyTopic[];
  questions: StudyQuestion[];
  timetable: TimetableEntry[];
  progress: ReadingProgressMap;
}

function mapBibleBook(item: ApiBibleBook): BibleBook {
  return {
    id: item.id,
    order: item.order,
    name: item.name,
    shortName: item.short_name,
    chapters: item.chapters,
    testament: item.testament,
    category: item.category,
  };
}

function mapReadingRound(item: ApiReadingRound): ReadingRound {
  return {
    id: item.id,
    roundNumber: item.round_number,
    startedAt: item.started_at,
    completedAt: item.completed_at || undefined,
    isActive: item.is_active,
    chaptersCompleted: item.chapters_completed,
    totalChapters: item.total_chapters,
    durationDays: item.duration_days,
    notes: item.notes || '',
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  };
}

function mapPrepQuestion(item: ApiPrepQuestion): PrepQuestion {
  return {
    id: item.id,
    question: item.question,
    resolved: item.resolved,
  };
}

function mapTimetableEntry(item: ApiTimetableEntry): TimetableEntry {
  return {
    id: item.id,
    scheduledDate: item.scheduled_date,
    passage: item.passage,
    bookId: item.book_id || undefined,
    chaptersPlanned: item.chapters_planned || [],
    topicTitle: item.topic_title,
    prepNotes: item.prep_notes,
    prepQuestions: (item.prep_questions || []).map(mapPrepQuestion),
    completed: item.completed,
    linkedStudyId: item.linked_study_id || undefined,
  };
}

function mapStudySession(item: ApiStudySession): StudySession {
  return {
    id: item.id,
    date: item.date,
    passage: item.passage,
    bookId: item.book_id || undefined,
    chaptersCovered: item.chapters_covered || [],
    durationMinutes: item.duration_minutes ?? undefined,
    timetableId: item.timetable_id || undefined,
    reflections: {
      aboutJehovah: item.about_jehovah || '',
      bibleMessage: item.bible_message || '',
      personalApplication: item.personal_application || '',
      helpingOthers: item.helping_others || '',
    },
    preStudyResponses: item.pre_study_responses || [],
    notes: item.notes || '',
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  };
}

function mapStudyQuestion(item: ApiStudyQuestion): StudyQuestion {
  return {
    id: item.id,
    question: item.question,
    reference: item.reference || '',
    bookId: item.book_id || undefined,
    topic: item.topic || 'General Study',
    linkedStudyId: item.linked_study_id || undefined,
    status: item.status,
    answerNotes: item.answer_notes || '',
    sourceNotes: item.source_notes || '',
    createdAt: item.created_at,
    answeredAt: item.answered_at || undefined,
  };
}

function mapStudyTopic(item: ApiStudyTopic): StudyTopic {
  return {
    id: item.id,
    title: item.title,
    category: item.category || '',
    keyScriptures: item.key_scriptures || '',
    status: item.status,
    summary: item.summary || '',
    reasoning: item.reasoning || '',
    guidingQuestions: item.guiding_questions || [],
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  };
}

function mapDashboard(data: ApiDashboardResponse): BibleStudyDashboard {
  return {
    books: (data.books || []).map(mapBibleBook),
    activeRound: mapReadingRound(data.active_round),
    rounds: (data.rounds || []).map(mapReadingRound),
    studies: (data.studies || []).map(mapStudySession),
    topics: (data.topics || []).map(mapStudyTopic),
    questions: (data.questions || []).map(mapStudyQuestion),
    timetable: (data.timetable || []).map(mapTimetableEntry),
    progress: data.progress || {},
  };
}

function toStudyPayload(
  input: Omit<StudySession, 'id' | 'createdAt' | 'updatedAt'>
) {
  return {
    date: input.date,
    passage: input.passage,
    book_id: input.bookId || '',
    chapters_covered: input.chaptersCovered || [],
    duration_minutes: input.durationMinutes ?? null,
    timetable_id: input.timetableId || null,
    about_jehovah: input.reflections.aboutJehovah || '',
    bible_message: input.reflections.bibleMessage || '',
    personal_application: input.reflections.personalApplication || '',
    helping_others: input.reflections.helpingOthers || '',
    pre_study_responses: input.preStudyResponses || [],
    notes: input.notes || '',
  };
}

function toQuestionPatchPayload(patch: Partial<StudyQuestion>) {
  const payload: Record<string, unknown> = {};
  if (patch.question !== undefined) payload.question = patch.question;
  if (patch.reference !== undefined) payload.reference = patch.reference;
  if (patch.bookId !== undefined) payload.book_id = patch.bookId || '';
  if (patch.topic !== undefined) payload.topic = patch.topic;
  if (patch.linkedStudyId !== undefined) payload.linked_study_id = patch.linkedStudyId || null;
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.answerNotes !== undefined) payload.answer_notes = patch.answerNotes;
  if (patch.sourceNotes !== undefined) payload.source_notes = patch.sourceNotes;
  return payload;
}

function toTopicPayload(
  input: Omit<StudyTopic, 'id' | 'createdAt' | 'updatedAt'>
) {
  return {
    title: input.title,
    category: input.category || '',
    key_scriptures: input.keyScriptures || '',
    status: input.status,
    summary: input.summary || '',
    reasoning: input.reasoning || '',
    guiding_questions: input.guidingQuestions || [],
  };
}

function toTopicPatchPayload(patch: Partial<StudyTopic>) {
  const payload: Record<string, unknown> = {};
  if (patch.title !== undefined) payload.title = patch.title;
  if (patch.category !== undefined) payload.category = patch.category;
  if (patch.keyScriptures !== undefined) {
    payload.key_scriptures = patch.keyScriptures;
  }
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.summary !== undefined) payload.summary = patch.summary;
  if (patch.reasoning !== undefined) payload.reasoning = patch.reasoning;
  if (patch.guidingQuestions !== undefined) {
    payload.guiding_questions = patch.guidingQuestions;
  }
  return payload;
}

function toTimetablePayload(entry: Omit<TimetableEntry, 'id'>) {
  return {
    scheduled_date: entry.scheduledDate,
    passage: entry.passage,
    book_id: entry.bookId || '',
    chapters_planned: entry.chaptersPlanned || [],
    topic_title: entry.topicTitle || '',
    prep_notes: entry.prepNotes || '',
    completed: Boolean(entry.completed),
    linked_study_id: entry.linkedStudyId || null,
  };
}

function toTimetablePatchPayload(patch: Partial<TimetableEntry>) {
  const payload: Record<string, unknown> = {};
  if (patch.scheduledDate !== undefined) {
    payload.scheduled_date = patch.scheduledDate;
  }
  if (patch.passage !== undefined) payload.passage = patch.passage;
  if (patch.bookId !== undefined) payload.book_id = patch.bookId || '';
  if (patch.chaptersPlanned !== undefined) {
    payload.chapters_planned = patch.chaptersPlanned;
  }
  if (patch.topicTitle !== undefined) payload.topic_title = patch.topicTitle;
  if (patch.prepNotes !== undefined) payload.prep_notes = patch.prepNotes;
  if (patch.completed !== undefined) payload.completed = patch.completed;
  if (patch.linkedStudyId !== undefined) {
    payload.linked_study_id = patch.linkedStudyId || null;
  }
  return payload;
}

function triggerJsonDownload(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const bibleStudyService = {
  async fetchDashboard(): Promise<BibleStudyDashboard> {
    const data = await apiRequest<ApiDashboardResponse>('/bible-study/dashboard/');
    return mapDashboard(data);
  },

  async createStudy(
    input: Omit<StudySession, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<StudySession> {
    const data = await apiRequest<ApiStudySession>('/bible-study/studies/', {
      method: 'POST',
      body: JSON.stringify(toStudyPayload(input)),
    });
    return mapStudySession(data);
  },

  async updateStudy(
    id: string,
    input: Omit<StudySession, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<StudySession> {
    const data = await apiRequest<ApiStudySession>(`/bible-study/studies/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(toStudyPayload(input)),
    });
    return mapStudySession(data);
  },

  async deleteStudy(id: string): Promise<void> {
    await apiRequest<void>(`/bible-study/studies/${id}/`, {
      method: 'DELETE',
    });
  },

  async createQuestion(
    input: Omit<StudyQuestion, 'id' | 'createdAt' | 'status' | 'answerNotes' | 'sourceNotes'> &
      Partial<Pick<StudyQuestion, 'status' | 'answerNotes' | 'sourceNotes'>>
  ): Promise<StudyQuestion> {
    const data = await apiRequest<ApiStudyQuestion>('/bible-study/questions/', {
      method: 'POST',
      body: JSON.stringify({
        question: input.question.trim(),
        reference: input.reference.trim(),
        book_id: input.bookId || '',
        topic: input.topic.trim() || 'General Study',
        linked_study_id: input.linkedStudyId || null,
        status: input.status || 'open',
        answer_notes: input.answerNotes || '',
        source_notes: input.sourceNotes || '',
      }),
    });
    return mapStudyQuestion(data);
  },

  async updateQuestion(
    id: string,
    patch: Partial<StudyQuestion>
  ): Promise<StudyQuestion> {
    const data = await apiRequest<ApiStudyQuestion>(
      `/bible-study/questions/${id}/`,
      {
        method: 'PATCH',
        body: JSON.stringify(toQuestionPatchPayload(patch)),
      }
    );
    return mapStudyQuestion(data);
  },

  async deleteQuestion(id: string): Promise<void> {
    await apiRequest<void>(`/bible-study/questions/${id}/`, {
      method: 'DELETE',
    });
  },

  async createTopic(
    input: Omit<StudyTopic, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<StudyTopic> {
    const data = await apiRequest<ApiStudyTopic>('/bible-study/topics/', {
      method: 'POST',
      body: JSON.stringify(toTopicPayload(input)),
    });
    return mapStudyTopic(data);
  },

  async updateTopic(id: string, patch: Partial<StudyTopic>): Promise<StudyTopic> {
    const data = await apiRequest<ApiStudyTopic>(`/bible-study/topics/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(toTopicPatchPayload(patch)),
    });
    return mapStudyTopic(data);
  },

  async deleteTopic(id: string): Promise<void> {
    await apiRequest<void>(`/bible-study/topics/${id}/`, {
      method: 'DELETE',
    });
  },

  async createTimetableEntry(
    entry: Omit<TimetableEntry, 'id'>
  ): Promise<TimetableEntry> {
    const data = await apiRequest<ApiTimetableEntry>('/bible-study/timetable/', {
      method: 'POST',
      body: JSON.stringify(toTimetablePayload(entry)),
    });
    return mapTimetableEntry(data);
  },

  async updateTimetableEntry(
    id: string,
    patch: Partial<TimetableEntry>
  ): Promise<TimetableEntry> {
    const data = await apiRequest<ApiTimetableEntry>(
      `/bible-study/timetable/${id}/`,
      {
        method: 'PATCH',
        body: JSON.stringify(toTimetablePatchPayload(patch)),
      }
    );
    return mapTimetableEntry(data);
  },

  async deleteTimetableEntry(id: string): Promise<void> {
    await apiRequest<void>(`/bible-study/timetable/${id}/`, {
      method: 'DELETE',
    });
  },

  async addPrepQuestion(
    timetableId: string,
    questionText: string
  ): Promise<PrepQuestion> {
    const data = await apiRequest<ApiPrepQuestion>(
      `/bible-study/timetable/${timetableId}/prep-questions/`,
      {
        method: 'POST',
        body: JSON.stringify({ question: questionText.trim() }),
      }
    );
    return mapPrepQuestion(data);
  },

  async removePrepQuestion(
    timetableId: string,
    prepQuestionId: string
  ): Promise<void> {
    await apiRequest<void>(
      `/bible-study/timetable/${timetableId}/prep-questions/${prepQuestionId}/`,
      { method: 'DELETE' }
    );
  },

  async toggleChapter(
    bookId: string,
    chapter: number
  ): Promise<{ chapters: number[]; chaptersCompleted: number }> {
    const data = await apiRequest<ApiProgressUpdateResponse>(
      `/bible-study/progress/${bookId}/toggle/`,
      {
        method: 'POST',
        body: JSON.stringify({ chapter }),
      }
    );
    return {
      chapters: data.chapters,
      chaptersCompleted: data.chapters_completed,
    };
  },

  async setBookChapters(
    bookId: string,
    chapters: number[]
  ): Promise<{ chapters: number[]; chaptersCompleted: number }> {
    const data = await apiRequest<ApiProgressUpdateResponse>(
      `/bible-study/progress/${bookId}/`,
      {
        method: 'PUT',
        body: JSON.stringify({ chapters }),
      }
    );
    return {
      chapters: data.chapters,
      chaptersCompleted: data.chapters_completed,
    };
  },

  async updateRound(
    roundId: string,
    patch: { startedAt?: string; notes?: string }
  ): Promise<ReadingRound> {
    const payload: Record<string, unknown> = {};
    if (patch.startedAt !== undefined) payload.started_at = patch.startedAt;
    if (patch.notes !== undefined) payload.notes = patch.notes;
    const data = await apiRequest<ApiReadingRound>(
      `/bible-study/rounds/${roundId}/`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return mapReadingRound(data);
  },

  async completeRoundAndReset(options: {
    notes?: string;
    force?: boolean;
  }): Promise<{
    completedRound: ReadingRound;
    activeRound: ReadingRound;
    rounds: ReadingRound[];
    progress: ReadingProgressMap;
  }> {
    const data = await apiRequest<ApiCompleteRoundResponse>(
      '/bible-study/rounds/complete-and-reset/',
      {
        method: 'POST',
        body: JSON.stringify({
          notes: options.notes || '',
          force: Boolean(options.force),
        }),
      }
    );
    return {
      completedRound: mapReadingRound(data.completed_round),
      activeRound: mapReadingRound(data.active_round),
      rounds: (data.rounds || []).map(mapReadingRound),
      progress: data.progress || {},
    };
  },

  async exportSnapshot(): Promise<void> {
    const data = await apiRequest<ApiExportResponse>('/bible-study/export/');
    const snapshot = {
      exportedAt: data.exported_at,
      schemaVersion: data.schema_version,
      ...mapDashboard(data),
    };
    triggerJsonDownload(
      `berean-study-backup-${new Date().toISOString().slice(0, 10)}.json`,
      snapshot
    );
  },
};
