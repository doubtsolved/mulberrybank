import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft20Regular,
  ArrowRight20Regular,
  Bookmark16Filled,
  Bookmark16Regular,
  CheckmarkCircle20Filled,
  EyeOff20Regular,
  Flag20Filled,
  Flag20Regular,
  FolderAdd20Regular,
  History20Regular,
  Info20Regular,
  Key20Regular,
  Play20Regular,
  Timer20Regular,
  Warning20Regular,
} from '../components/Icons';
import { formatDuration, loadSubjectFromBank } from '../lib/data';
import { useStudyStore } from '../context/StudyStore';
import type {
  ConfidenceLevel,
  Manifest,
  SavedQuestionRef,
  SubjectData,
  YearId,
} from '../types';

export interface QuizPreset {
  yearId: YearId;
  bankId: string;
  slug: string;
  chapterIndex: number; // -1 for all
  listId?: string;
}

interface QuizItem {
  id: string;
  q: string;
  opts: string[];
  tags: string[];
  note: string | null;
  subject: string;
  slug: string;
  chapter: string;
  yearId: YearId;
  bankId: string;
}

interface QuizViewProps {
  manifest: Manifest;
  preset: QuizPreset | null;
  onClearPreset: () => void;
  onOpenListPicker: (q: Omit<SavedQuestionRef, 'savedAt'>) => void;
}

type Phase = 'setup' | 'active' | 'review';
type TimerMode = 'stopwatch' | 'countdown' | 'off';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function QuizView({ manifest, preset, onClearPreset, onOpenListPicker }: QuizViewProps) {
  const {
    store,
    isBookmarked,
    toggleBookmark,
    setMcqKey,
    setStatus,
    recordQuizAttempt,
    clearQuizHistory,
    addManyToList,
    showToast,
  } = useStudyStore();

  const [phase, setPhase] = useState<Phase>('setup');

  // Setup state
  const [sourceType, setSourceType] = useState<'bank' | 'list'>(preset?.listId ? 'list' : 'bank');
  const [yearId, setYearId] = useState<YearId>(preset?.yearId ?? 'final');
  const [bankId, setBankId] = useState<string>(preset?.bankId ?? 'combined');
  const [slug, setSlug] = useState<string>(preset?.slug ?? 'medicine');
  const [chapterIndex, setChapterIndex] = useState<number>(preset?.chapterIndex ?? -1);
  const [listId, setListId] = useState<string>(preset?.listId ?? store.lists[0]?.id ?? '');
  const [count, setCount] = useState<number>(20);
  const [shuffleItems, setShuffleItems] = useState<boolean>(true);
  const [onlyKeyed, setOnlyKeyed] = useState<boolean>(false);
  const [timerMode, setTimerMode] = useState<TimerMode>('stopwatch');
  const [countdownMin, setCountdownMin] = useState<number>(15);

  const [subjectData, setSubjectData] = useState<SubjectData | null>(null);
  const [loadingBank, setLoadingBank] = useState(false);

  // Active quiz state
  const [items, setItems] = useState<QuizItem[]>([]);
  const [scopeLabel, setScopeLabel] = useState('');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [eliminated, setEliminated] = useState<Record<string, number[]>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [confidence, setConfidence] = useState<Record<string, ConfidenceLevel>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'missed' | 'flagged' | 'unkeyed'>('all');
  const timerRef = useRef<number | null>(null);

  // Apply incoming preset once
  useEffect(() => {
    if (!preset) return;
    if (preset.listId) {
      setSourceType('list');
      setListId(preset.listId);
    } else {
      setSourceType('bank');
      setYearId(preset.yearId);
      setBankId(preset.bankId);
      setSlug(preset.slug);
      setChapterIndex(preset.chapterIndex);
    }
    setPhase('setup');
    onClearPreset();
  }, [preset, onClearPreset]);

  const yearMeta = useMemo(
    () => manifest.years.find((y) => y.id === yearId) ?? manifest.years[0],
    [manifest, yearId]
  );

  // Banks with MCQs in selected year
  const mcqBanks = useMemo(
    () => yearMeta.banks.filter((b) => b.mcqs > 0),
    [yearMeta]
  );

  useEffect(() => {
    if (mcqBanks.length > 0 && !mcqBanks.some((b) => b.id === bankId)) {
      setBankId(mcqBanks[0].id);
    }
  }, [mcqBanks, bankId]);

  const bankMeta = useMemo(
    () => mcqBanks.find((b) => b.id === bankId) ?? yearMeta.banks[0],
    [mcqBanks, yearMeta, bankId]
  );

  const mcqSubjects = useMemo(
    () => bankMeta.subjects.filter((s) => s.mcqCount > 0),
    [bankMeta]
  );

  useEffect(() => {
    if (mcqSubjects.length > 0 && !mcqSubjects.some((s) => s.slug === slug)) {
      setSlug(mcqSubjects[0].slug);
      setChapterIndex(-1);
    }
  }, [mcqSubjects, slug]);

  // Load selected subject for chapter dropdown & pool counts
  useEffect(() => {
    if (sourceType !== 'bank' || !slug || !bankMeta) {
      setSubjectData(null);
      return;
    }
    let active = true;
    setLoadingBank(true);
    loadSubjectFromBank(yearId, bankMeta.id, slug)
      .then((d) => {
        if (active) setSubjectData(d);
      })
      .catch(() => {
        if (active) setSubjectData(null);
      })
      .finally(() => {
        if (active) setLoadingBank(false);
      });
    return () => {
      active = false;
    };
  }, [sourceType, yearId, bankMeta, slug]);

  // Build available MCQ pool
  const availablePool = useMemo<QuizItem[]>(() => {
    if (sourceType === 'list') {
      const list = store.lists.find((l) => l.id === listId);
      if (!list) return [];
      const arr: QuizItem[] = [];
      for (const id of list.itemIds) {
        const ref = store.bookmarks[id];
        if (!ref || ref.kind !== 'mcq' || !ref.opts || ref.opts.length < 2) continue;
        if (onlyKeyed && store.mcqKeys[ref.id] === undefined) continue;
        arr.push({
          id: ref.id,
          q: ref.q,
          opts: ref.opts,
          tags: ref.tags,
          note: ref.note ?? null,
          subject: ref.subject,
          slug: ref.slug,
          chapter: ref.chapter,
          yearId: ref.yearId,
          bankId: ref.bankId,
        });
      }
      return arr;
    }

    if (!subjectData) return [];
    const displaySubj = manifest.subjectMeta[slug]?.display ?? subjectData.subject;
    const chaps = chapterIndex === -1
      ? subjectData.chapters
      : subjectData.chapters[chapterIndex]
        ? [subjectData.chapters[chapterIndex]]
        : [];
    const arr: QuizItem[] = [];
    for (const ch of chaps) {
      for (const m of ch.mcqs) {
        if (m.opts.length < 2) continue;
        if (onlyKeyed && store.mcqKeys[m.id] === undefined) continue;
        arr.push({
          id: m.id,
          q: m.q,
          opts: m.opts,
          tags: m.tags,
          note: m.note,
          subject: displaySubj,
          slug,
          chapter: ch.name,
          yearId,
          bankId: bankMeta.id,
        });
      }
    }
    return arr;
  }, [sourceType, listId, store.lists, store.bookmarks, store.mcqKeys, onlyKeyed, subjectData, chapterIndex, manifest, slug, yearId, bankMeta]);

  // Timer tick during active quiz
  useEffect(() => {
    if (phase !== 'active' || timerMode === 'off') {
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }
    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (timerMode === 'countdown' && next >= countdownMin * 60) {
          window.clearInterval(timerRef.current!);
          return next;
        }
        return next;
      });
    }, 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [phase, timerMode, countdownMin]);

  // Finish quiz automatically if countdown expires
  useEffect(() => {
    if (phase === 'active' && timerMode === 'countdown' && elapsedSec >= countdownMin * 60 && items.length > 0) {
      finishQuiz();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsedSec]);

  // Keyboard shortcuts during active quiz
  useEffect(() => {
    if (phase !== 'active') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      const cur = items[currentIdx];
      if (!cur) return;
      const key = e.key.toLowerCase();
      if (key === 'arrowright' || key === 'j') {
        setCurrentIdx((i) => Math.min(items.length - 1, i + 1));
      } else if (key === 'arrowleft' || key === 'k') {
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (key === 'f') {
        setFlagged((f) => ({ ...f, [cur.id]: !f[cur.id] }));
      } else if (['a', 'b', 'c', 'd', '1', '2', '3', '4'].includes(key)) {
        const idx = 'abcd'.includes(key) ? 'abcd'.indexOf(key) : Number(key) - 1;
        if (idx >= 0 && idx < cur.opts.length) {
          setAnswers((a) => ({ ...a, [cur.id]: idx }));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, items, currentIdx]);

  const startQuiz = () => {
    if (availablePool.length === 0) return;
    const picked = (shuffleItems ? shuffle(availablePool) : availablePool).slice(
      0,
      Math.min(count, availablePool.length)
    );
    const label =
      sourceType === 'list'
        ? store.lists.find((l) => l.id === listId)?.name ?? 'Custom List'
        : `${manifest.subjectMeta[slug]?.display ?? slug}${chapterIndex >= 0 && subjectData?.chapters[chapterIndex] ? ` · ${subjectData.chapters[chapterIndex].name}` : ''}`;

    setItems(picked);
    setScopeLabel(label);
    setCurrentIdx(0);
    setAnswers({});
    setEliminated({});
    setFlagged({});
    setConfidence({});
    setElapsedSec(0);
    setReviewFilter('all');
    setPhase('active');
  };

  const finishQuiz = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    let answered = 0;
    let keyedCount = 0;
    let correctCount = 0;
    let flaggedCount = 0;
    let sureCount = 0;
    for (const item of items) {
      if (answers[item.id] !== undefined) answered++;
      const k = store.mcqKeys[item.id];
      if (k !== undefined) {
        keyedCount++;
        if (answers[item.id] === k) correctCount++;
      }
      if (flagged[item.id]) flaggedCount++;
      if (confidence[item.id] === 'sure') sureCount++;
    }
    recordQuizAttempt({
      scopeLabel,
      total: items.length,
      answered,
      keyedCount,
      correctCount,
      flaggedCount,
      sureCount,
      durationSec: elapsedSec,
    });
    setPhase('review');
  };

  const toggleEliminate = (itemId: string, oi: number) => {
    setEliminated((prev) => {
      const list = prev[itemId] ?? [];
      const next = list.includes(oi) ? list.filter((x) => x !== oi) : [...list, oi];
      return { ...prev, [itemId]: next };
    });
  };

  const makeRef = (item: QuizItem): Omit<SavedQuestionRef, 'savedAt'> => ({
    id: item.id,
    kind: 'mcq',
    yearId: item.yearId,
    bankId: item.bankId,
    slug: item.slug,
    subject: item.subject,
    chapter: item.chapter,
    section: 'MCQ',
    q: item.q,
    tags: item.tags,
    opts: item.opts,
    note: item.note,
  });

  // Review live computed metrics (updates immediately when user enters/edits a key during review!)
  const reviewStats = useMemo(() => {
    let answered = 0;
    let keyed = 0;
    let correct = 0;
    let missed = 0;
    let flaggedCount = 0;
    let sure = 0;
    let unsure = 0;
    let guess = 0;
    for (const it of items) {
      const a = answers[it.id];
      const k = store.mcqKeys[it.id];
      if (a !== undefined) answered++;
      if (k !== undefined) {
        keyed++;
        if (a === k) correct++;
        else if (a !== undefined) missed++;
      }
      if (flagged[it.id]) flaggedCount++;
      const c = confidence[it.id];
      if (c === 'sure') sure++;
      else if (c === 'unsure') unsure++;
      else if (c === 'guess') guess++;
    }
    return { answered, keyed, correct, missed, flaggedCount, sure, unsure, guess };
  }, [items, answers, store.mcqKeys, flagged, confidence]);

  const filteredReviewItems = useMemo(() => {
    return items.filter((it) => {
      const k = store.mcqKeys[it.id];
      const a = answers[it.id];
      if (reviewFilter === 'missed') return k !== undefined && a !== k;
      if (reviewFilter === 'flagged') return Boolean(flagged[it.id]);
      if (reviewFilter === 'unkeyed') return k === undefined;
      return true;
    });
  }, [items, reviewFilter, store.mcqKeys, answers, flagged]);

  const sendMissedToList = () => {
    const targetList = store.lists[0];
    if (!targetList) {
      showToast('Create a revision list in the Lists tab first');
      return;
    }
    const toAdd = items.filter((it) => {
      const k = store.mcqKeys[it.id];
      const a = answers[it.id];
      return Boolean(flagged[it.id]) || (k !== undefined && a !== k);
    });
    if (toAdd.length === 0) {
      showToast('No flagged or missed questions to add');
      return;
    }
    addManyToList(targetList.id, toAdd.map(makeRef));
  };

  if (phase === 'setup') {
    return (
      <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-10 animate-settle">
        <div className="border-b pb-6" style={{ borderColor: 'var(--border-rule)' }}>
          <p className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
            Active Recall · {manifest.totals.mcqs.toLocaleString()} MCQs indexed
          </p>
          <h1 className="font-display mt-1.5 text-3xl font-semibold tracking-tight sm:text-4xl" style={{ color: 'var(--ink-primary)' }}>
            MCQ Practice &amp; Score Review
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Your source file includes options and 162 official editorial notes without a pre-stored answer key. Practice with option elimination and confidence ratings, and record your own verified key per question to score accuracy honestly.
          </p>
        </div>

        <div className="mt-8 rounded-xl border p-6 space-y-6" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-rule)' }}>
          {/* Source Toggle */}
          <div className="inline-flex gap-1 rounded-lg p-1" style={{ backgroundColor: 'var(--bg-surface)' }}>
            {(['bank', 'list'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSourceType(s)}
                className="focus-ring cursor-pointer rounded-md px-4 py-1.5 text-xs font-medium transition-colors"
                style={{
                  backgroundColor: sourceType === s ? 'var(--bg-elevated)' : 'transparent',
                  color: sourceType === s ? 'var(--ink-primary)' : 'var(--ink-muted)',
                }}
              >
                {s === 'bank' ? 'From Question Bank' : 'From Revision List'}
              </button>
            ))}
          </div>

          {sourceType === 'bank' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>Academic Year</span>
                <select
                  value={yearId}
                  onChange={(e) => setYearId(e.target.value as YearId)}
                  className="focus-ring w-full rounded-lg border px-3 py-2.5 text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
                >
                  {manifest.years.map((y) => (
                    <option key={y.id} value={y.id}>{y.label}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>Question Bank</span>
                <select
                  value={bankId}
                  onChange={(e) => setBankId(e.target.value)}
                  className="focus-ring w-full rounded-lg border px-3 py-2.5 text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
                >
                  {mcqBanks.map((b) => (
                    <option key={b.id} value={b.id}>{b.label} ({b.mcqs.toLocaleString()} MCQs)</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>Subject</span>
                <select
                  value={slug}
                  onChange={(e) => { setSlug(e.target.value); setChapterIndex(-1); }}
                  className="focus-ring w-full rounded-lg border px-3 py-2.5 text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
                >
                  {mcqSubjects.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {manifest.subjectMeta[s.slug]?.display ?? s.subject} ({s.mcqCount})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>Chapter</span>
                <select
                  value={chapterIndex}
                  onChange={(e) => setChapterIndex(Number(e.target.value))}
                  disabled={!subjectData}
                  className="focus-ring w-full rounded-lg border px-3 py-2.5 text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
                >
                  <option value={-1}>All chapters</option>
                  {subjectData?.chapters.map((ch, i) =>
                    ch.mcqs.length > 0 ? (
                      <option key={ch.name} value={i}>{ch.name} ({ch.mcqs.length})</option>
                    ) : null
                  )}
                </select>
              </label>
            </div>
          ) : (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>Revision List</span>
              <select
                value={listId}
                onChange={(e) => setListId(e.target.value)}
                className="focus-ring w-full rounded-lg border px-3 py-2.5 text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
              >
                {store.lists.length === 0 ? (
                  <option value="">No lists available</option>
                ) : (
                  store.lists.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))
                )}
              </select>
            </label>
          )}

          {/* Session Options */}
          <div className="grid gap-4 border-t pt-5 sm:grid-cols-3" style={{ borderColor: 'var(--border-rule)' }}>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>Batch Size</span>
              <select
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="focus-ring w-full rounded-lg border px-3 py-2 text-sm font-mono-tab"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
              >
                {[10, 20, 30, 50, 100].map((n) => (
                  <option key={n} value={n}>{n} questions</option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>Timer</span>
              <select
                value={timerMode}
                onChange={(e) => setTimerMode(e.target.value as TimerMode)}
                className="focus-ring w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
              >
                <option value="stopwatch">Stopwatch</option>
                <option value="countdown">Countdown</option>
                <option value="off">Untimed</option>
              </select>
            </label>

            {timerMode === 'countdown' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>Minutes</span>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={countdownMin}
                  onChange={(e) => setCountdownMin(Math.max(1, Number(e.target.value) || 1))}
                  className="focus-ring w-full rounded-lg border px-3 py-2 text-sm font-mono-tab"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
                />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={shuffleItems}
                onChange={(e) => setShuffleItems(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Shuffle order</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={onlyKeyed}
                onChange={(e) => setOnlyKeyed(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Only questions with my saved answer key</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-5" style={{ borderColor: 'var(--border-rule)' }}>
            <span className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
              {loadingBank
                ? 'Loading MCQ pool...'
                : `${availablePool.length.toLocaleString()} MCQ${availablePool.length === 1 ? '' : 's'} available in selection`}
            </span>
            <button
              type="button"
              disabled={loadingBank || availablePool.length === 0}
              onClick={startQuiz}
              className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Play20Regular className="h-4 w-4" />
              Start Session
            </button>
          </div>
        </div>

        {/* Recent History */}
        {store.quizHistory.length > 0 && (
          <section className="mt-10">
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--border-rule)' }}>
              <h2 className="font-display inline-flex items-center gap-2 text-xl font-semibold">
                <History20Regular className="h-5 w-5" style={{ color: 'var(--ink-muted)' }} />
                Recent Sessions
              </h2>
              <button
                type="button"
                onClick={clearQuizHistory}
                className="focus-ring cursor-pointer text-xs font-medium hover:opacity-75"
                style={{ color: 'var(--ink-muted)' }}
              >
                Clear history
              </button>
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--border-rule)' }}>
              {store.quizHistory.slice(0, 8).map((h) => (
                <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" style={{ borderColor: 'var(--border-rule)' }}>
                  <div className="min-w-0">
                    <div className="font-medium truncate">{h.scopeLabel}</div>
                    <div className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {new Date(h.createdAt).toLocaleDateString()} · {h.answered}/{h.total} answered · {formatDuration(h.durationSec)}
                    </div>
                  </div>
                  <div className="font-mono-tab text-xs font-semibold" style={{ color: h.keyedCount > 0 ? 'var(--mastered)' : 'var(--ink-muted)' }}>
                    {h.keyedCount > 0
                      ? `${h.correctCount}/${h.keyedCount} keyed (${Math.round((h.correctCount / h.keyedCount) * 100)}%)`
                      : `${h.sureCount} confident · ${h.flaggedCount} flagged`}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  if (phase === 'active') {
    const cur = items[currentIdx];
    const selected = answers[cur.id];
    const elim = eliminated[cur.id] ?? [];
    const isFlagged = Boolean(flagged[cur.id]);
    const conf = confidence[cur.id];
    const keyed = store.mcqKeys[cur.id];
    const saved = isBookmarked(cur.id);
    const displayTime =
      timerMode === 'countdown'
        ? formatDuration(Math.max(0, countdownMin * 60 - elapsedSec))
        : formatDuration(elapsedSec);

    return (
      <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 animate-settle">
        {/* Session Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border-rule)' }}>
          <div className="min-w-0">
            <div className="text-xs truncate" style={{ color: 'var(--ink-muted)' }}>{scopeLabel}</div>
            <div className="font-mono-tab text-sm font-semibold">
              Question {currentIdx + 1} of {items.length}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {timerMode !== 'off' && (
              <span className="inline-flex items-center gap-1.5 font-mono-tab text-sm font-medium" style={{ color: 'var(--ink-secondary)' }}>
                <Timer20Regular className="h-4 w-4" />
                {displayTime}
              </span>
            )}
            <button
              type="button"
              onClick={finishQuiz}
              className="focus-ring cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Finish &amp; Review
            </button>
          </div>
        </div>

        {/* Progress hairline */}
        <div className="h-1 w-full overflow-hidden" style={{ backgroundColor: 'var(--border-rule)' }}>
          <div
            className="h-full transition-all duration-200"
            style={{
              width: `${((currentIdx + 1) / items.length) * 100}%`,
              backgroundColor: 'var(--accent)',
            }}
          />
        </div>

        {/* Question Card */}
        <article
          className="mt-6 rounded-xl border p-6 sm:p-8"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-rule)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
            <span className="font-mono-tab">
              {cur.subject} · {cur.chapter}
              {cur.tags.length > 0 ? ` · ${cur.tags.slice(0, 4).join(' · ')}` : ''}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setFlagged((f) => ({ ...f, [cur.id]: !f[cur.id] }))}
                className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-xs font-medium"
                style={{
                  color: isFlagged ? 'var(--flagged)' : 'var(--ink-muted)',
                  backgroundColor: isFlagged ? 'var(--flagged-soft)' : 'transparent',
                }}
              >
                {isFlagged ? <Flag20Filled className="h-4 w-4" /> : <Flag20Regular className="h-4 w-4" />}
                {isFlagged ? 'Flagged' : 'Flag'}
              </button>
              <button
                type="button"
                onClick={() => toggleBookmark(makeRef(cur))}
                className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-xs font-medium"
                style={{ color: saved ? 'var(--accent)' : 'var(--ink-muted)' }}
              >
                {saved ? <Bookmark16Filled className="h-3.5 w-3.5" /> : <Bookmark16Regular className="h-3.5 w-3.5" />}
                {saved ? 'Saved' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => onOpenListPicker(makeRef(cur))}
                className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-xs font-medium"
                style={{ color: 'var(--ink-muted)' }}
                aria-label="Add to list"
              >
                <FolderAdd20Regular className="h-4 w-4" />
              </button>
            </div>
          </div>

          <h2 className="mt-4 text-lg font-medium leading-relaxed sm:text-xl" style={{ color: 'var(--ink-primary)' }}>
            {cur.q}
          </h2>

          <div className="mt-6 space-y-2.5">
            {cur.opts.map((opt, oi) => {
              const isSelected = selected === oi;
              const isElim = elim.includes(oi);
              const isKey = keyed === oi;
              return (
                <div key={oi} className="flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => setAnswers((a) => ({ ...a, [cur.id]: oi }))}
                    className="focus-ring flex flex-1 cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors"
                    style={{
                      backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      borderColor: isSelected ? 'var(--accent)' : 'var(--border-rule)',
                      color: 'var(--ink-primary)',
                      opacity: isElim ? 0.45 : 1,
                    }}
                  >
                    <span
                      className="font-mono-tab mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border text-xs font-semibold"
                      style={{
                        borderColor: isSelected ? 'var(--accent)' : 'var(--border-strong)',
                        backgroundColor: isSelected ? 'var(--accent)' : 'transparent',
                        color: isSelected ? 'var(--accent-ink)' : 'var(--ink-secondary)',
                      }}
                    >
                      {String.fromCharCode(65 + oi)}
                    </span>
                    <span className={`pt-0.5 leading-snug ${isElim ? 'line-through' : ''}`}>{opt}</span>
                    {isKey && (
                      <span className="ml-auto inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium" style={{ color: 'var(--mastered)' }}>
                        <Key20Regular className="h-3.5 w-3.5" />
                        Key
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleEliminate(cur.id, oi)}
                    aria-label={isElim ? `Restore option ${String.fromCharCode(65 + oi)}` : `Eliminate option ${String.fromCharCode(65 + oi)}`}
                    title="Cross out option"
                    className="focus-ring flex cursor-pointer items-center justify-center rounded-lg border px-2.5 transition-colors hover:opacity-80"
                    style={{
                      borderColor: 'var(--border-rule)',
                      backgroundColor: isElim ? 'var(--bg-hover)' : 'transparent',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    <EyeOff20Regular className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {cur.note && (
            <div
              className="mt-5 flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--star-soft)',
                borderColor: 'var(--border-rule)',
                color: 'var(--ink-primary)',
              }}
            >
              <Info20Regular className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--star)' }} />
              <span>Official dataset note: {cur.note}</span>
            </div>
          )}

          {/* Confidence + Personal Key Row */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t pt-4" style={{ borderColor: 'var(--border-rule)' }}>
            <div className="flex items-center gap-1.5">
              <span className="mr-1 text-xs" style={{ color: 'var(--ink-muted)' }}>Confidence:</span>
              {(['sure', 'unsure', 'guess'] as ConfidenceLevel[]).map((level) => {
                const active = conf === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setConfidence((c) => ({ ...c, [cur.id]: level }))}
                    className="focus-ring cursor-pointer rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      color: active ? 'var(--accent)' : 'var(--ink-muted)',
                    }}
                  >
                    {level}
                  </button>
                );
              })}
            </div>

            {selected !== undefined && (
              <button
                type="button"
                onClick={() => setMcqKey(cur.id, keyed === selected ? null : selected)}
                className="focus-ring inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium transition-opacity hover:opacity-80"
                style={{ color: keyed === selected ? 'var(--mastered)' : 'var(--ink-secondary)' }}
              >
                <Key20Regular className="h-3.5 w-3.5" />
                {keyed === selected
                  ? `Saved ${String.fromCharCode(65 + selected)} as answer key`
                  : `Save ${String.fromCharCode(65 + selected)} as my key`}
              </button>
            )}
          </div>
        </article>

        {/* Bottom Prev / Next + Navigator Dots */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-4 py-2 text-xs font-medium disabled:opacity-40"
            style={{ borderColor: 'var(--border-rule)', backgroundColor: 'var(--bg-surface)' }}
          >
            <ArrowLeft20Regular className="h-4 w-4" />
            Previous
          </button>

          <span className="hidden text-xs sm:inline" style={{ color: 'var(--ink-muted)' }}>
            Shortcuts: A–D select · F flag · ←/→ navigate
          </span>

          {currentIdx < items.length - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.min(items.length - 1, i + 1))}
              className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Next
              <ArrowRight20Regular className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={finishQuiz}
              className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold"
              style={{ backgroundColor: 'var(--mastered)', color: '#FFFFFF' }}
            >
              Finish Session
            </button>
          )}
        </div>

        {/* Compact Question Map */}
        <div className="mt-6 flex flex-wrap gap-1.5">
          {items.map((it, idx) => {
            const isCur = idx === currentIdx;
            const hasAns = answers[it.id] !== undefined;
            const isFl = Boolean(flagged[it.id]);
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                className="focus-ring font-mono-tab h-8 w-8 cursor-pointer rounded border text-xs font-medium transition-colors"
                style={{
                  borderColor: isCur ? 'var(--accent)' : isFl ? 'var(--flagged)' : 'var(--border-rule)',
                  backgroundColor: isCur
                    ? 'var(--accent)'
                    : hasAns
                      ? 'var(--accent-soft)'
                      : 'var(--bg-surface)',
                  color: isCur ? 'var(--accent-ink)' : isFl ? 'var(--flagged)' : 'var(--ink-primary)',
                }}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // REVIEW PHASE
  return (
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8 animate-settle">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-6" style={{ borderColor: 'var(--border-rule)' }}>
        <div>
          <p className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
            Session Review · {scopeLabel} · {formatDuration(elapsedSec)}
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold">Quiz Summary</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={sendMissedToList}
            className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-medium"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-rule)' }}
          >
            <FolderAdd20Regular className="h-4 w-4" />
            Save Flagged/Missed
          </button>
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="focus-ring cursor-pointer rounded-md px-4 py-2 text-xs font-semibold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            New Session
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="mt-6 grid grid-cols-2 divide-y border-b sm:grid-cols-4 sm:divide-x sm:divide-y-0" style={{ borderColor: 'var(--border-rule)' }}>
        <div className="py-4 pr-4">
          <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>Answered</div>
          <div className="font-mono-tab mt-1 text-2xl font-semibold">
            {reviewStats.answered}/{items.length}
          </div>
        </div>
        <div className="py-4 pl-4 sm:px-5" style={{ borderColor: 'var(--border-rule)' }}>
          <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>Keyed Accuracy</div>
          <div className="font-mono-tab mt-1 text-2xl font-semibold" style={{ color: 'var(--mastered)' }}>
            {reviewStats.keyed > 0
              ? `${Math.round((reviewStats.correct / reviewStats.keyed) * 100)}%`
              : '—'}
          </div>
          <div className="font-mono-tab text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {reviewStats.correct}/{reviewStats.keyed} keyed
          </div>
        </div>
        <div className="py-4 pr-4 sm:px-5" style={{ borderColor: 'var(--border-rule)' }}>
          <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>Confidence</div>
          <div className="font-mono-tab mt-1 text-sm font-semibold">
            {reviewStats.sure} sure · {reviewStats.unsure} unsure · {reviewStats.guess} guess
          </div>
        </div>
        <div className="py-4 pl-4 sm:px-5" style={{ borderColor: 'var(--border-rule)' }}>
          <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>Flagged</div>
          <div className="font-mono-tab mt-1 text-2xl font-semibold" style={{ color: 'var(--flagged)' }}>
            {reviewStats.flaggedCount}
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="mt-6 flex flex-wrap gap-1 rounded-lg p-1 w-fit" style={{ backgroundColor: 'var(--bg-surface)' }}>
        {([
          ['all', `All (${items.length})`],
          ['missed', `Missed (${reviewStats.missed})`],
          ['flagged', `Flagged (${reviewStats.flaggedCount})`],
          ['unkeyed', `Unkeyed (${items.length - reviewStats.keyed})`],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setReviewFilter(id)}
            className="focus-ring cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor: reviewFilter === id ? 'var(--bg-elevated)' : 'transparent',
              color: reviewFilter === id ? 'var(--ink-primary)' : 'var(--ink-muted)',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="mt-3 text-xs" style={{ color: 'var(--ink-muted)' }}>
        Tip: Click any option below to record or update your verified answer key—accuracy recalculates instantly and syncs across the entire app.
      </p>

      {/* Detailed Review List */}
      <div className="mt-4 divide-y" style={{ borderColor: 'var(--border-rule)' }}>
        {filteredReviewItems.map((item, idx) => {
          const picked = answers[item.id];
          const keyed = store.mcqKeys[item.id];
          const isCorrect = keyed !== undefined && picked === keyed;
          const isWrong = keyed !== undefined && picked !== undefined && picked !== keyed;
          return (
            <article key={item.id} className="py-5" style={{ borderColor: 'var(--border-rule)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
                <span className="font-mono-tab">
                  #{idx + 1} · {item.chapter}
                  {item.tags.length > 0 ? ` · ${item.tags.slice(0, 3).join(' · ')}` : ''}
                </span>
                <div className="flex items-center gap-3">
                  {isCorrect && (
                    <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--mastered)' }}>
                      <CheckmarkCircle20Filled className="h-4 w-4" />
                      Matched key
                    </span>
                  )}
                  {isWrong && (
                    <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--flagged)' }}>
                      <Warning20Regular className="h-4 w-4" />
                      Differs from key
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setStatus(item.id, isCorrect ? 'mastered' : 'revised')}
                    className="focus-ring cursor-pointer font-medium hover:opacity-80"
                    style={{ color: 'var(--accent)' }}
                  >
                    Mark {isCorrect ? 'Mastered' : 'Revised'}
                  </button>
                </div>
              </div>

              <p className="mt-2 text-sm font-medium leading-relaxed" style={{ color: 'var(--ink-primary)' }}>
                {item.q}
              </p>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {item.opts.map((opt, oi) => {
                  const isPick = picked === oi;
                  const isKey = keyed === oi;
                  const borderColor = isKey
                    ? 'var(--mastered)'
                    : isPick && isWrong
                      ? 'var(--flagged)'
                      : isPick
                        ? 'var(--accent)'
                        : 'var(--border-rule)';
                  const bg = isKey
                    ? 'var(--mastered-soft)'
                    : isPick && isWrong
                      ? 'var(--flagged-soft)'
                      : isPick
                        ? 'var(--accent-soft)'
                        : 'var(--bg-surface)';
                  return (
                    <button
                      key={oi}
                      type="button"
                      onClick={() => setMcqKey(item.id, isKey ? null : oi)}
                      className="focus-ring flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors"
                      style={{ borderColor, backgroundColor: bg, color: 'var(--ink-primary)' }}
                    >
                      <span className="font-mono-tab font-semibold shrink-0">{String.fromCharCode(65 + oi)}.</span>
                      <span className="flex-1 leading-snug">{opt}</span>
                      <span className="font-mono-tab shrink-0 text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                        {isKey ? 'KEY' : isPick ? 'YOURS' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              {item.note && (
                <p className="mt-2.5 text-xs" style={{ color: 'var(--star)' }}>
                  Note: {item.note}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
