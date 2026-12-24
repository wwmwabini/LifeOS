import { useCallback, useEffect, useRef, useState } from 'react';
import { bibleStudyService } from '../services/bibleStudyService';
import {
  BibleBook,
  ReadingProgressMap,
  ReadingRound,
  StudyQuestion,
  StudySession,
  StudyTopic,
  TimetableEntry,
} from '../types';

const DEBOUNCE_MS = 400;

export function useBibleStudy() {
  const [books, setBooks] = useState<BibleBook[]>([]);
  const [activeRound, setActiveRound] = useState<ReadingRound | null>(null);
  const [rounds, setRounds] = useState<ReadingRound[]>([]);
  const [studies, setStudies] = useState<StudySession[]>([]);
  const [questions, setQuestions] = useState<StudyQuestion[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [topics, setTopics] = useState<StudyTopic[]>([]);
  const [progress, setProgress] = useState<ReadingProgressMap>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const questionTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const questionPatchesRef = useRef<Record<string, Partial<StudyQuestion>>>({});
  const timetableTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const timetablePatchesRef = useRef<Record<string, Partial<TimetableEntry>>>({});

  const applyDashboard = useCallback(
    (data: {
      books: BibleBook[];
      activeRound: ReadingRound;
      rounds: ReadingRound[];
      studies: StudySession[];
      questions: StudyQuestion[];
      timetable: TimetableEntry[];
      topics: StudyTopic[];
      progress: ReadingProgressMap;
    }) => {
      setBooks(data.books);
      setActiveRound(data.activeRound);
      setRounds(data.rounds);
      setStudies(data.studies);
      setQuestions(data.questions);
      setTimetable(data.timetable);
      setTopics(data.topics);
      setProgress(data.progress);
    },
    []
  );

  const reportError = useCallback((err: unknown, fallback: string) => {
    setError(err instanceof Error ? err.message : fallback);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await bibleStudyService.fetchDashboard();
      applyDashboard(data);
    } catch (err) {
      reportError(err, 'Failed to load Berean Study Log data.');
    } finally {
      setIsLoading(false);
    }
  }, [applyDashboard, reportError]);

  useEffect(() => {
    void refresh();
    return () => {
      Object.values(questionTimersRef.current).forEach(clearTimeout);
      Object.values(timetableTimersRef.current).forEach(clearTimeout);
    };
  }, [refresh]);

  const syncActiveRoundCount = useCallback((count: number) => {
    setActiveRound((prev) => (prev ? { ...prev, chaptersCompleted: count } : prev));
    setRounds((prev) =>
      prev.map((r) => (r.isActive ? { ...r, chaptersCompleted: count } : r))
    );
  }, []);

  const markChaptersRead = (bookId: string, chapters: number[], markAsRead = true) => {
    setProgress((prev) => {
      const existing = new Set(prev[bookId] || []);
      chapters.forEach((ch) => {
        if (markAsRead) existing.add(ch);
        else existing.delete(ch);
      });
      const sorted = Array.from(existing).sort((a, b) => a - b);
      const next = { ...prev };
      if (sorted.length === 0) {
        delete next[bookId];
      } else {
        next[bookId] = sorted;
      }
      const total = Object.values(next).reduce((sum, list) => sum + list.length, 0);
      syncActiveRoundCount(total);
      return next;
    });
  };

  const toggleChapter = (bookId: string, chapter: number) => {
    const previous = progress[bookId] || [];
    const isRead = previous.includes(chapter);
    markChaptersRead(bookId, [chapter], !isRead);

    void bibleStudyService
      .toggleChapter(bookId, chapter)
      .then(({ chapters: serverChapters, chaptersCompleted }) => {
        setProgress((prev) => {
          const next = { ...prev };
          if (serverChapters.length === 0) delete next[bookId];
          else next[bookId] = serverChapters;
          return next;
        });
        syncActiveRoundCount(chaptersCompleted);
      })
      .catch((err) => {
        setProgress((prev) => {
          const next = { ...prev };
          if (previous.length === 0) delete next[bookId];
          else next[bookId] = previous;
          return next;
        });
        reportError(err, 'Failed to update reading progress.');
      });
  };

  const setBookChapters = (bookId: string, totalChapters: number, markAll: boolean) => {
    const previous = progress[bookId] || [];
    const nextChapters = markAll
      ? Array.from({ length: totalChapters }, (_, i) => i + 1)
      : [];

    setProgress((prev) => {
      const next = { ...prev };
      if (nextChapters.length === 0) delete next[bookId];
      else next[bookId] = nextChapters;
      const total = Object.values(next).reduce((sum, list) => sum + list.length, 0);
      syncActiveRoundCount(total);
      return next;
    });

    void bibleStudyService
      .setBookChapters(bookId, nextChapters)
      .then(({ chapters: serverChapters, chaptersCompleted }) => {
        setProgress((prev) => {
          const next = { ...prev };
          if (serverChapters.length === 0) delete next[bookId];
          else next[bookId] = serverChapters;
          return next;
        });
        syncActiveRoundCount(chaptersCompleted);
      })
      .catch((err) => {
        setProgress((prev) => {
          const next = { ...prev };
          if (previous.length === 0) delete next[bookId];
          else next[bookId] = previous;
          return next;
        });
        reportError(err, 'Failed to update book reading progress.');
      });
  };

  const updateRound = async (
    roundId: string,
    patch: { startedAt?: string; notes?: string }
  ) => {
    const updated = await bibleStudyService.updateRound(roundId, patch);
    setRounds((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    if (updated.isActive) {
      setActiveRound(updated);
    }
  };

  const completeRoundAndReset = async (options: {
    notes?: string;
    force?: boolean;
  }) => {
    const result = await bibleStudyService.completeRoundAndReset(options);
    setActiveRound(result.activeRound);
    setRounds(result.rounds);
    setProgress(result.progress);
  };

  const saveStudy = (
    sessionInput: Omit<StudySession, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => {
    const isUpdate = Boolean(
      sessionInput.id && studies.some((s) => s.id === sessionInput.id)
    );
    const { id, ...payload } = sessionInput;

    const request = isUpdate && id
      ? bibleStudyService.updateStudy(id, payload)
      : bibleStudyService.createStudy(payload);

    void request
      .then((saved) => {
        setStudies((prev) =>
          isUpdate
            ? prev.map((s) => (s.id === saved.id ? saved : s))
            : [saved, ...prev]
        );
        if (saved.timetableId) {
          setTimetable((prev) =>
            prev.map((item) =>
              item.id === saved.timetableId
                ? { ...item, completed: true, linkedStudyId: saved.id }
                : item
            )
          );
        }
        if (saved.bookId && saved.chaptersCovered && saved.chaptersCovered.length > 0) {
          markChaptersRead(saved.bookId, saved.chaptersCovered, true);
        }
      })
      .catch((err) => reportError(err, 'Failed to save study session.'));
  };

  const deleteStudy = (id: string) => {
    const prevStudies = studies;
    const prevTimetable = timetable;
    setStudies((prev) => prev.filter((s) => s.id !== id));
    setTimetable((prev) =>
      prev.map((t) =>
        t.linkedStudyId === id ? { ...t, completed: false, linkedStudyId: undefined } : t
      )
    );

    void bibleStudyService.deleteStudy(id).catch((err) => {
      setStudies(prevStudies);
      setTimetable(prevTimetable);
      reportError(err, 'Failed to delete study session.');
    });
  };

  const addQuestion = (
    input: Omit<StudyQuestion, 'id' | 'createdAt' | 'status' | 'answerNotes' | 'sourceNotes'> &
      Partial<Pick<StudyQuestion, 'status' | 'answerNotes' | 'sourceNotes'>>
  ) => {
    void bibleStudyService
      .createQuestion(input)
      .then((created) => {
        setQuestions((prev) => [created, ...prev]);
      })
      .catch((err) => reportError(err, 'Failed to save question.'));
  };

  const flushQuestionPatch = (id: string) => {
    const timer = questionTimersRef.current[id];
    if (timer) {
      clearTimeout(timer);
      delete questionTimersRef.current[id];
    }
    const patch = questionPatchesRef.current[id];
    if (!patch) return;
    delete questionPatchesRef.current[id];

    void bibleStudyService
      .updateQuestion(id, patch)
      .then((updated) => {
        setQuestions((prev) =>
          prev.map((q) => (q.id === updated.id ? { ...q, ...updated } : q))
        );
      })
      .catch((err) => reportError(err, 'Failed to update question.'));
  };

  const updateQuestion = (id: string, patch: Partial<StudyQuestion>) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== id) return q;
        const nextStatus = patch.status ?? q.status;
        return {
          ...q,
          ...patch,
          answeredAt:
            nextStatus === 'answered'
              ? q.answeredAt || new Date().toISOString()
              : patch.status
              ? undefined
              : q.answeredAt,
        };
      })
    );

    questionPatchesRef.current[id] = {
      ...questionPatchesRef.current[id],
      ...patch,
    };

    const isImmediate = patch.status !== undefined;
    if (isImmediate) {
      flushQuestionPatch(id);
      return;
    }

    if (questionTimersRef.current[id]) {
      clearTimeout(questionTimersRef.current[id]);
    }
    questionTimersRef.current[id] = setTimeout(() => {
      flushQuestionPatch(id);
    }, DEBOUNCE_MS);
  };

  const deleteQuestion = (id: string) => {
    if (questionTimersRef.current[id]) {
      clearTimeout(questionTimersRef.current[id]);
      delete questionTimersRef.current[id];
    }
    delete questionPatchesRef.current[id];

    const previous = questions;
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    void bibleStudyService.deleteQuestion(id).catch((err) => {
      setQuestions(previous);
      reportError(err, 'Failed to delete question.');
    });
  };

  const saveTopic = (
    topicInput: Omit<StudyTopic, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => {
    const isUpdate = Boolean(
      topicInput.id && topics.some((t) => t.id === topicInput.id)
    );
    const { id, ...payload } = topicInput;

    const request = isUpdate && id
      ? bibleStudyService.updateTopic(id, payload)
      : bibleStudyService.createTopic(payload);

    void request
      .then((saved) => {
        setTopics((prev) =>
          isUpdate
            ? prev.map((t) => (t.id === saved.id ? saved : t))
            : [saved, ...prev]
        );
      })
      .catch((err) => reportError(err, 'Failed to save study topic.'));
  };

  const updateTopic = (id: string, patch: Partial<StudyTopic>) => {
    const previous = topics;
    const now = new Date().toISOString();
    setTopics((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: now } : t))
    );
    void bibleStudyService
      .updateTopic(id, patch)
      .then((saved) => {
        setTopics((prev) => prev.map((t) => (t.id === saved.id ? saved : t)));
      })
      .catch((err) => {
        setTopics(previous);
        reportError(err, 'Failed to update study topic.');
      });
  };

  const deleteTopic = (id: string) => {
    const previous = topics;
    setTopics((prev) => prev.filter((t) => t.id !== id));
    void bibleStudyService.deleteTopic(id).catch((err) => {
      setTopics(previous);
      reportError(err, 'Failed to delete study topic.');
    });
  };

  const addTimetableEntry = (entry: Omit<TimetableEntry, 'id'>) => {
    void bibleStudyService
      .createTimetableEntry(entry)
      .then((created) => {
        setTimetable((prev) =>
          [...prev, created].sort((a, b) =>
            a.scheduledDate.localeCompare(b.scheduledDate)
          )
        );
      })
      .catch((err) => reportError(err, 'Failed to add timetable entry.'));
  };

  const flushTimetablePatch = (id: string) => {
    const timer = timetableTimersRef.current[id];
    if (timer) {
      clearTimeout(timer);
      delete timetableTimersRef.current[id];
    }
    const patch = timetablePatchesRef.current[id];
    if (!patch) return;
    delete timetablePatchesRef.current[id];

    void bibleStudyService
      .updateTimetableEntry(id, patch)
      .then((updated) => {
        setTimetable((prev) =>
          prev
            .map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
            .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
        );
      })
      .catch((err) => reportError(err, 'Failed to update timetable entry.'));
  };

  const updateTimetableEntry = (id: string, patch: Partial<TimetableEntry>) => {
    setTimetable((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, ...patch } : item))
        .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
    );

    timetablePatchesRef.current[id] = {
      ...timetablePatchesRef.current[id],
      ...patch,
    };

    const isImmediate =
      patch.completed !== undefined || patch.scheduledDate !== undefined;
    if (isImmediate) {
      flushTimetablePatch(id);
      return;
    }

    if (timetableTimersRef.current[id]) {
      clearTimeout(timetableTimersRef.current[id]);
    }
    timetableTimersRef.current[id] = setTimeout(() => {
      flushTimetablePatch(id);
    }, DEBOUNCE_MS);
  };

  const deleteTimetableEntry = (id: string) => {
    if (timetableTimersRef.current[id]) {
      clearTimeout(timetableTimersRef.current[id]);
      delete timetableTimersRef.current[id];
    }
    delete timetablePatchesRef.current[id];

    const previous = timetable;
    setTimetable((prev) => prev.filter((item) => item.id !== id));
    void bibleStudyService.deleteTimetableEntry(id).catch((err) => {
      setTimetable(previous);
      reportError(err, 'Failed to delete timetable entry.');
    });
  };

  const addPrepQuestionToTimetable = (timetableId: string, questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed) return;

    void bibleStudyService
      .addPrepQuestion(timetableId, trimmed)
      .then((created) => {
        setTimetable((prev) =>
          prev.map((item) =>
            item.id === timetableId
              ? { ...item, prepQuestions: [...item.prepQuestions, created] }
              : item
          )
        );
      })
      .catch((err) => reportError(err, 'Failed to add prep question.'));
  };

  const removePrepQuestionFromTimetable = (
    timetableId: string,
    prepQuestionId: string
  ) => {
    const previous = timetable;
    setTimetable((prev) =>
      prev.map((item) =>
        item.id === timetableId
          ? {
              ...item,
              prepQuestions: item.prepQuestions.filter(
                (pq) => pq.id !== prepQuestionId
              ),
            }
          : item
      )
    );
    void bibleStudyService
      .removePrepQuestion(timetableId, prepQuestionId)
      .catch((err) => {
        setTimetable(previous);
        reportError(err, 'Failed to remove prep question.');
      });
  };

  const exportAllJson = () => {
    void bibleStudyService
      .exportSnapshot()
      .catch((err) => reportError(err, 'Failed to export backup.'));
  };

  return {
    books,
    activeRound,
    rounds,
    studies,
    questions,
    timetable,
    topics,
    progress,
    isLoading,
    error,
    clearError,
    refresh,
    toggleChapter,
    markChaptersRead,
    setBookChapters,
    updateRound,
    completeRoundAndReset,
    saveStudy,
    deleteStudy,
    addQuestion,
    updateQuestion,
    deleteQuestion,
    saveTopic,
    updateTopic,
    deleteTopic,
    addTimetableEntry,
    updateTimetableEntry,
    deleteTimetableEntry,
    addPrepQuestionToTimetable,
    removePrepQuestionFromTimetable,
    exportAllJson,
  };
}
