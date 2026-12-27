import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  LastOpened,
  MasteryStatus,
  QuizAttempt,
  RevisionList,
  SavedQuestionRef,
  StudyStoreData,
} from '../types';

const STORAGE_KEY = 'folio_medica_store_v1';

export interface ToastItem {
  id: string;
  message: string;
  undo?: () => void;
}

function getDefaultTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function createInitialStore(): StudyStoreData {
  return {
    version: 1,
    progress: {},
    bookmarks: {},
    lists: [
      {
        id: 'list-preprof',
        name: 'Pre-Prof Must Revise',
        description: 'High-yield theory & clinical cases queued for final sweep.',
        itemIds: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ],
    mcqKeys: {},
    quizHistory: [],
    lastOpened: null,
    prefs: {
      theme: getDefaultTheme(),
      fontScale: 1,
    },
  };
}

function parseStore(raw: string | null): StudyStoreData {
  if (!raw) return createInitialStore();
  try {
    const parsed = JSON.parse(raw) as Partial<StudyStoreData>;
    return {
      version: 1,
      progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
      bookmarks: parsed.bookmarks && typeof parsed.bookmarks === 'object' ? parsed.bookmarks : {},
      lists: Array.isArray(parsed.lists) ? parsed.lists : [],
      mcqKeys: parsed.mcqKeys && typeof parsed.mcqKeys === 'object' ? parsed.mcqKeys : {},
      quizHistory: Array.isArray(parsed.quizHistory) ? parsed.quizHistory : [],
      lastOpened: parsed.lastOpened ?? null,
      prefs: {
        theme: parsed.prefs?.theme === 'dark' ? 'dark' : 'light',
        fontScale:
          typeof parsed.prefs?.fontScale === 'number' &&
          parsed.prefs.fontScale >= 0.85 &&
          parsed.prefs.fontScale <= 1.3
            ? parsed.prefs.fontScale
            : 1,
      },
    };
  } catch {
    return createInitialStore();
  }
}

interface StudyStoreContextValue {
  store: StudyStoreData;
  toast: ToastItem | null;
  dismissToast: () => void;
  showToast: (message: string, undo?: () => void) => void;
  getStatus: (id: string) => MasteryStatus;
  setStatus: (id: string, status: MasteryStatus, ref?: Omit<SavedQuestionRef, 'savedAt'>) => void;
  cycleStatus: (id: string, ref?: Omit<SavedQuestionRef, 'savedAt'>) => void;
  isBookmarked: (id: string) => boolean;
  toggleBookmark: (ref: Omit<SavedQuestionRef, 'savedAt'>) => void;
  ensureQuestionSaved: (ref: Omit<SavedQuestionRef, 'savedAt'>) => void;
  createList: (name: string, description?: string) => string;
  renameList: (listId: string, name: string, description?: string) => void;
  deleteList: (listId: string) => void;
  toggleItemInList: (listId: string, ref: Omit<SavedQuestionRef, 'savedAt'>) => void;
  addManyToList: (listId: string, refs: Omit<SavedQuestionRef, 'savedAt'>[]) => void;
  getListsContaining: (id: string) => RevisionList[];
  setMcqKey: (id: string, optionIndex: number | null) => void;
  recordQuizAttempt: (attempt: Omit<QuizAttempt, 'id' | 'createdAt'>) => void;
  clearQuizHistory: () => void;
  setLastOpened: (loc: LastOpened) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setFontScale: (scale: number) => void;
  exportBackup: () => StudyStoreData;
  importBackup: (payload: unknown) => { ok: boolean; message: string };
  counts: {
    revised: number;
    mastered: number;
    bookmarked: number;
    keyedMcqs: number;
    listCount: number;
  };
}

const StudyStoreContext = createContext<StudyStoreContextValue | null>(null);

export function StudyStoreProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<StudyStoreData>(() => {
    try {
      return parseStore(localStorage.getItem(STORAGE_KEY));
    } catch {
      return createInitialStore();
    }
  });

  const [toast, setToast] = useState<ToastItem | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync theme class + reader scale CSS variable cleanly
  useEffect(() => {
    const root = document.documentElement;
    if (store.prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.setProperty('--reader-scale', String(store.prefs.fontScale));
  }, [store.prefs.theme, store.prefs.fontScale]);

  // Persist to localStorage synchronously on change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore quota errors gracefully
    }
  }, [store]);

  // Cross-tab instant synchronization
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setStore(parseStore(e.newValue));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const showToast = useCallback((message: string, undo?: () => void) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: `${Date.now()}-${Math.random()}`, message, undo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, undo ? 4600 : 2800);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const getStatus = useCallback(
    (id: string): MasteryStatus => store.progress[id] ?? 'unread',
    [store.progress]
  );

  const setStatus = useCallback(
    (id: string, status: MasteryStatus) => {
      const prev = store.progress[id] ?? 'unread';
      if (prev === status) return;
      setStore((s) => {
        const nextProgress = { ...s.progress };
        if (status === 'unread') delete nextProgress[id];
        else nextProgress[id] = status;
        return { ...s, progress: nextProgress };
      });
      const label =
        status === 'mastered'
          ? 'Marked as mastered'
          : status === 'revised'
            ? 'Marked as revised'
            : 'Cleared progress status';
      showToast(label, () => {
        setStore((s) => {
          const restored = { ...s.progress };
          if (prev === 'unread') delete restored[id];
          else restored[id] = prev;
          return { ...s, progress: restored };
        });
      });
    },
    [store.progress, showToast]
  );

  const cycleStatus = useCallback(
    (id: string) => {
      const cur = store.progress[id] ?? 'unread';
      const next: MasteryStatus =
        cur === 'unread' ? 'revised' : cur === 'revised' ? 'mastered' : 'unread';
      setStatus(id, next);
    },
    [store.progress, setStatus]
  );

  const isBookmarked = useCallback(
    (id: string) => Boolean(store.bookmarks[id]),
    [store.bookmarks]
  );

  const ensureQuestionSaved = useCallback((ref: Omit<SavedQuestionRef, 'savedAt'>) => {
    setStore((s) => {
      if (s.bookmarks[ref.id]) return s;
      return {
        ...s,
        bookmarks: {
          ...s.bookmarks,
          [ref.id]: { ...ref, savedAt: Date.now() },
        },
      };
    });
  }, []);

  const toggleBookmark = useCallback(
    (ref: Omit<SavedQuestionRef, 'savedAt'>) => {
      const existed = Boolean(store.bookmarks[ref.id]);
      const prevEntry = store.bookmarks[ref.id];
      const prevLists = store.lists;
      setStore((s) => {
        const nextBm = { ...s.bookmarks };
        let nextLists = s.lists;
        if (existed) {
          delete nextBm[ref.id];
          nextLists = s.lists.map((l) =>
            l.itemIds.includes(ref.id)
              ? { ...l, itemIds: l.itemIds.filter((x) => x !== ref.id), updatedAt: Date.now() }
              : l
          );
        } else {
          nextBm[ref.id] = { ...ref, savedAt: Date.now() };
        }
        return { ...s, bookmarks: nextBm, lists: nextLists };
      });
      showToast(
        existed ? 'Removed from bookmarks' : 'Saved to bookmarks',
        () => {
          setStore((s) => {
            const bm = { ...s.bookmarks };
            if (existed && prevEntry) bm[ref.id] = prevEntry;
            else delete bm[ref.id];
            return { ...s, bookmarks: bm, lists: existed ? prevLists : s.lists };
          });
        }
      );
    },
    [store.bookmarks, store.lists, showToast]
  );

  const createList = useCallback(
    (name: string, description = ''): string => {
      const trimmed = name.trim();
      if (!trimmed) return '';
      const id = `list-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const now = Date.now();
      setStore((s) => ({
        ...s,
        lists: [
          { id, name: trimmed, description: description.trim(), itemIds: [], createdAt: now, updatedAt: now },
          ...s.lists,
        ],
      }));
      showToast(`Created list "${trimmed}"`);
      return id;
    },
    [showToast]
  );

  const renameList = useCallback(
    (listId: string, name: string, description = '') => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setStore((s) => ({
        ...s,
        lists: s.lists.map((l) =>
          l.id === listId
            ? { ...l, name: trimmed, description: description.trim(), updatedAt: Date.now() }
            : l
        ),
      }));
      showToast(`Updated list "${trimmed}"`);
    },
    [showToast]
  );

  const deleteList = useCallback(
    (listId: string) => {
      const target = store.lists.find((l) => l.id === listId);
      if (!target) return;
      setStore((s) => ({
        ...s,
        lists: s.lists.filter((l) => l.id !== listId),
      }));
      showToast(`Deleted "${target.name}"`, () => {
        setStore((s) => ({ ...s, lists: [target, ...s.lists] }));
      });
    },
    [store.lists, showToast]
  );

  const toggleItemInList = useCallback(
    (listId: string, ref: Omit<SavedQuestionRef, 'savedAt'>) => {
      const list = store.lists.find((l) => l.id === listId);
      if (!list) return;
      const inList = list.itemIds.includes(ref.id);
      setStore((s) => {
        const nextBm = inList
          ? s.bookmarks
          : s.bookmarks[ref.id]
            ? s.bookmarks
            : { ...s.bookmarks, [ref.id]: { ...ref, savedAt: Date.now() } };
        const nextLists = s.lists.map((l) => {
          if (l.id !== listId) return l;
          return {
            ...l,
            itemIds: inList
              ? l.itemIds.filter((x) => x !== ref.id)
              : [ref.id, ...l.itemIds],
            updatedAt: Date.now(),
          };
        });
        return { ...s, bookmarks: nextBm, lists: nextLists };
      });
      showToast(inList ? `Removed from ${list.name}` : `Added to ${list.name}`);
    },
    [store.lists, showToast]
  );

  const addManyToList = useCallback(
    (listId: string, refs: Omit<SavedQuestionRef, 'savedAt'>[]) => {
      if (refs.length === 0) return;
      const list = store.lists.find((l) => l.id === listId);
      if (!list) return;
      const now = Date.now();
      setStore((s) => {
        const nextBm = { ...s.bookmarks };
        for (const r of refs) {
          if (!nextBm[r.id]) nextBm[r.id] = { ...r, savedAt: now };
        }
        const nextLists = s.lists.map((l) => {
          if (l.id !== listId) return l;
          const set = new Set(l.itemIds);
          for (const r of refs) set.add(r.id);
          return { ...l, itemIds: [...set], updatedAt: now };
        });
        return { ...s, bookmarks: nextBm, lists: nextLists };
      });
      showToast(`Added ${refs.length} item${refs.length === 1 ? '' : 's'} to ${list.name}`);
    },
    [store.lists, showToast]
  );

  const getListsContaining = useCallback(
    (id: string) => store.lists.filter((l) => l.itemIds.includes(id)),
    [store.lists]
  );

  const setMcqKey = useCallback(
    (id: string, optionIndex: number | null) => {
      setStore((s) => {
        const next = { ...s.mcqKeys };
        if (optionIndex === null) delete next[id];
        else next[id] = optionIndex;
        return { ...s, mcqKeys: next };
      });
      showToast(
        optionIndex === null
          ? 'Cleared personal answer key'
          : `Saved answer key: Option ${String.fromCharCode(65 + optionIndex)}`
      );
    },
    [showToast]
  );

  const recordQuizAttempt = useCallback((attempt: Omit<QuizAttempt, 'id' | 'createdAt'>) => {
    setStore((s) => ({
      ...s,
      quizHistory: [
        {
          ...attempt,
          id: `quiz-${Date.now().toString(36)}`,
          createdAt: Date.now(),
        },
        ...s.quizHistory,
      ].slice(0, 40),
    }));
  }, []);

  const clearQuizHistory = useCallback(() => {
    setStore((s) => ({ ...s, quizHistory: [] }));
    showToast('Cleared quiz history');
  }, [showToast]);

  const setLastOpened = useCallback((loc: LastOpened) => {
    setStore((s) => ({ ...s, lastOpened: loc }));
  }, []);

  const setTheme = useCallback((theme: 'light' | 'dark') => {
    setStore((s) => ({ ...s, prefs: { ...s.prefs, theme } }));
  }, []);

  const toggleTheme = useCallback(() => {
    setStore((s) => ({
      ...s,
      prefs: { ...s.prefs, theme: s.prefs.theme === 'dark' ? 'light' : 'dark' },
    }));
  }, []);

  const setFontScale = useCallback((fontScale: number) => {
    const clamped = Math.min(1.25, Math.max(0.88, Number(fontScale.toFixed(2))));
    setStore((s) => ({ ...s, prefs: { ...s.prefs, fontScale: clamped } }));
  }, []);

  const exportBackup = useCallback(() => store, [store]);

  const importBackup = useCallback((payload: unknown): { ok: boolean; message: string } => {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, message: 'Invalid backup file format.' };
    }
    const candidate = payload as Partial<StudyStoreData>;
    if (!candidate.progress && !candidate.bookmarks && !candidate.lists) {
      return { ok: false, message: 'Backup file does not contain Folio Medica data.' };
    }
    const validated = parseStore(JSON.stringify(candidate));
    setStore(validated);
    showToast('Restored study progress from backup');
    return {
      ok: true,
      message: `Restored ${Object.keys(validated.progress).length} progress marks and ${Object.keys(validated.bookmarks).length} bookmarks.`,
    };
  }, [showToast]);

  const counts = useMemo(() => {
    let revised = 0;
    let mastered = 0;
    for (const v of Object.values(store.progress)) {
      if (v === 'revised') revised++;
      else if (v === 'mastered') mastered++;
    }
    return {
      revised,
      mastered,
      bookmarked: Object.keys(store.bookmarks).length,
      keyedMcqs: Object.keys(store.mcqKeys).length,
      listCount: store.lists.length,
    };
  }, [store.progress, store.bookmarks, store.mcqKeys, store.lists]);

  const value = useMemo<StudyStoreContextValue>(
    () => ({
      store,
      toast,
      dismissToast,
      showToast,
      getStatus,
      setStatus,
      cycleStatus,
      isBookmarked,
      toggleBookmark,
      ensureQuestionSaved,
      createList,
      renameList,
      deleteList,
      toggleItemInList,
      addManyToList,
      getListsContaining,
      setMcqKey,
      recordQuizAttempt,
      clearQuizHistory,
      setLastOpened,
      setTheme,
      toggleTheme,
      setFontScale,
      exportBackup,
      importBackup,
      counts,
    }),
    [
      store,
      toast,
      dismissToast,
      showToast,
      getStatus,
      setStatus,
      cycleStatus,
      isBookmarked,
      toggleBookmark,
      ensureQuestionSaved,
      createList,
      renameList,
      deleteList,
      toggleItemInList,
      addManyToList,
      getListsContaining,
      setMcqKey,
      recordQuizAttempt,
      clearQuizHistory,
      setLastOpened,
      setTheme,
      toggleTheme,
      setFontScale,
      exportBackup,
      importBackup,
      counts,
    ]
  );

  return <StudyStoreContext.Provider value={value}>{children}</StudyStoreContext.Provider>;
}

export function useStudyStore(): StudyStoreContextValue {
  const ctx = useContext(StudyStoreContext);
  if (!ctx) throw new Error('useStudyStore must be used inside StudyStoreProvider');
  return ctx;
}
