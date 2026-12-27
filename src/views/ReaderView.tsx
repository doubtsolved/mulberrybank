import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft20Regular,
  ArrowSyncCircle16Regular,
  Bookmark16Filled,
  Bookmark16Regular,
  CheckmarkCircle16Filled,
  Circle16Regular,
  Dismiss20Regular,
  Filter20Regular,
  FolderAdd20Regular,
  Info20Regular,
  Key20Regular,
  List20Regular,
  Print20Regular,
  QuizNew20Regular,
  Search20Regular,
  TextFontSize20Regular,
  WeatherMoon20Regular,
  WeatherSunny20Regular,
  YieldStars,
} from '../components/Icons';
import {
  chapterInPaper,
  extractUniqueTags,
  getSectionDisplayLabel,
  hasPapersForSubject,
  loadSubjectFromBank,
  starsFor,
} from '../lib/data';
import { useStudyStore } from '../context/StudyStore';
import type {
  Manifest,
  MasteryStatus,
  McqQuestion,
  PrintTarget,
  ReaderTarget,
  SavedQuestionRef,
  SubjectData,
  TheoryQuestion,
  YearId,
} from '../types';

interface ReaderViewProps {
  manifest: Manifest;
  target: ReaderTarget;
  onChangeTarget: (next: ReaderTarget) => void;
  onBackHome: () => void;
  onOpenListPicker: (q: Omit<SavedQuestionRef, 'savedAt'>) => void;
  onOpenPrint: (pt: PrintTarget) => void;
  onStartQuiz: (yearId: YearId, bankId: string, slug: string, chapterIndex: number) => void;
}

const PAGE_SIZE = 60;

type StatusFilter = 'all' | 'unread' | 'revised' | 'mastered' | 'bookmarked';

export function ReaderView({
  manifest,
  target,
  onChangeTarget,
  onBackHome,
  onOpenListPicker,
  onOpenPrint,
  onStartQuiz,
}: ReaderViewProps) {
  const {
    store,
    getStatus,
    cycleStatus,
    setStatus,
    isBookmarked,
    toggleBookmark,
    getListsContaining,
    setMcqKey,
    setLastOpened,
    toggleTheme,
    setFontScale,
  } = useStudyStore();

  const [subjectData, setSubjectData] = useState<SubjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [chapterIndex, setChapterIndex] = useState<number>(target.chapterIndex ?? 0); // -1 means all chapters
  const [paper, setPaper] = useState<'all' | '1' | '2'>(target.paper ?? 'all');
  const [section, setSection] = useState<string>(target.section ?? 'all');
  const [search, setSearch] = useState<string>(target.search ?? '');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [minStars, setMinStars] = useState<number>(target.minStars ?? 0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const yearMeta = useMemo(
    () => manifest.years.find((y) => y.id === target.yearId) ?? manifest.years[0],
    [manifest, target.yearId]
  );
  const bankMeta = useMemo(
    () => yearMeta.banks.find((b) => b.id === target.bankId) ?? yearMeta.banks[0],
    [yearMeta, target.bankId]
  );
  const displaySubject =
    manifest.subjectMeta[target.slug]?.display ?? subjectData?.subject ?? target.slug;

  const subjectHasPapers = hasPapersForSubject(manifest, target.yearId, target.slug);

  // Sync incoming route target updates
  useEffect(() => {
    setChapterIndex(target.chapterIndex ?? 0);
    setPaper(target.paper ?? 'all');
    setSection(target.section ?? 'all');
    setSearch(target.search ?? '');
    setMinStars(target.minStars ?? 0);
    setTagFilter('all');
    setVisibleCount(PAGE_SIZE);
  }, [target.yearId, target.bankId, target.slug, target.chapterIndex, target.section, target.search, target.minStars, target.paper]);

  // Fetch active bank JSON slice cleanly
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    loadSubjectFromBank(target.yearId, target.bankId, target.slug)
      .then((data) => {
        if (!active) return;
        if (!data) {
          setError('Subject not found in this question bank.');
          setSubjectData(null);
        } else {
          setSubjectData(data);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load questions.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [target.yearId, target.bankId, target.slug]);

  // Record last opened position for instant Resume Reading
  useEffect(() => {
    if (!subjectData) return;
    setLastOpened({
      yearId: target.yearId,
      bankId: target.bankId,
      slug: target.slug,
      chapterIndex: Math.max(0, chapterIndex),
      section,
      timestamp: Date.now(),
    });
  }, [subjectData, target.yearId, target.bankId, target.slug, chapterIndex, section, setLastOpened]);

  // Compute live progress stats per chapter (reacts immediately to store changes!)
  const chapterStats = useMemo(() => {
    if (!subjectData) return [];
    return subjectData.chapters.map((ch) => {
      let revised = 0;
      let mastered = 0;
      let bookmarked = 0;
      const total = ch.theory.length + ch.mcqs.length;
      for (const q of ch.theory) {
        const st = store.progress[q.id];
        if (st === 'revised') revised++;
        else if (st === 'mastered') mastered++;
        if (store.bookmarks[q.id]) bookmarked++;
      }
      for (const m of ch.mcqs) {
        const st = store.progress[m.id];
        if (st === 'revised') revised++;
        else if (st === 'mastered') mastered++;
        if (store.bookmarks[m.id]) bookmarked++;
      }
      return { total, revised, mastered, bookmarked, pct: total ? ((revised + mastered) / total) * 100 : 0 };
    });
  }, [subjectData, store.progress, store.bookmarks]);

  const subjectTotals = useMemo(() => {
    let total = 0;
    let revised = 0;
    let mastered = 0;
    for (const s of chapterStats) {
      total += s.total;
      revised += s.revised;
      mastered += s.mastered;
    }
    return { total, revised, mastered, pct: total ? ((revised + mastered) / total) * 100 : 0 };
  }, [chapterStats]);

  // Filter chapters by Paper I / II
  const visibleChapters = useMemo(() => {
    if (!subjectData) return [];
    return subjectData.chapters
      .map((ch, idx) => ({ ch, idx }))
      .filter(({ idx }) => chapterInPaper(manifest, target.yearId, target.slug, idx, paper));
  }, [subjectData, manifest, target.yearId, target.slug, paper]);

  // Available sections within active chapter scope
  const activeScopeChapters = useMemo(() => {
    if (!subjectData) return [];
    if (chapterIndex === -1) return visibleChapters;
    const ch = subjectData.chapters[chapterIndex];
    return ch ? [{ ch, idx: chapterIndex }] : [];
  }, [subjectData, chapterIndex, visibleChapters]);

  const sectionCounts = useMemo(() => {
    const map = new Map<string, number>();
    let totalT = 0;
    let totalM = 0;
    for (const { ch } of activeScopeChapters) {
      for (const q of ch.theory) {
        map.set(q.sec, (map.get(q.sec) || 0) + 1);
        totalT++;
      }
      totalM += ch.mcqs.length;
    }
    return { map, totalT, totalM, all: totalT + totalM };
  }, [activeScopeChapters]);

  const availableTags = useMemo(() => {
    const lists: string[][] = [];
    for (const { ch } of activeScopeChapters) {
      for (const q of ch.theory) lists.push(q.tags);
      for (const m of ch.mcqs) lists.push(m.tags);
    }
    return extractUniqueTags(lists).slice(0, 60);
  }, [activeScopeChapters]);

  // Build filtered theory & MCQ lists
  const subjectYieldDenom = subjectData?.total || (subjectData ? subjectData.theoryCount + subjectData.mcqCount : 1);

  const filteredItems = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    const theoryMatches: { item: TheoryQuestion; chapterName: string; stars: number }[] = [];
    const mcqMatches: { item: McqQuestion; chapterName: string; stars: number }[] = [];

    const checkStatus = (id: string) => {
      if (statusFilter === 'all') return true;
      if (statusFilter === 'bookmarked') return Boolean(store.bookmarks[id]);
      return (store.progress[id] ?? 'unread') === statusFilter;
    };

    for (const { ch } of activeScopeChapters) {
      if (section !== 'MCQ') {
        for (const q of ch.theory) {
          if (section !== 'all' && q.sec !== section) continue;
          if (tagFilter !== 'all' && !q.tags.includes(tagFilter)) continue;
          const stars = bankMeta.isCombined ? starsFor(q.freq, subjectYieldDenom) : 0;
          if (minStars > 0 && stars < minStars) continue;
          if (!checkStatus(q.id)) continue;
          if (qLower) {
            const hay = `${q.q} ${q.topic} ${q.broad} ${q.tags.join(' ')} ${ch.name}`.toLowerCase();
            if (!hay.includes(qLower)) continue;
          }
          theoryMatches.push({ item: q, chapterName: ch.name, stars });
        }
      }
      if (section === 'all' || section === 'MCQ') {
        for (const m of ch.mcqs) {
          if (tagFilter !== 'all' && !m.tags.includes(tagFilter)) continue;
          const stars = bankMeta.isCombined ? starsFor(m.freq, subjectYieldDenom) : 0;
          if (minStars > 0 && stars < minStars) continue;
          if (!checkStatus(m.id)) continue;
          if (qLower) {
            const hay = `${m.q} ${m.opts.join(' ')} ${m.tags.join(' ')} ${m.note || ''} ${ch.name}`.toLowerCase();
            if (!hay.includes(qLower)) continue;
          }
          mcqMatches.push({ item: m, chapterName: ch.name, stars });
        }
      }
    }

    return { theoryMatches, mcqMatches, total: theoryMatches.length + mcqMatches.length };
  }, [activeScopeChapters, section, tagFilter, minStars, statusFilter, search, store.bookmarks, store.progress, bankMeta.isCombined, subjectYieldDenom]);

  // Group displayed theory slice by broad topic for monograph readability
  const pagedTheory = filteredItems.theoryMatches.slice(0, visibleCount);
  const remainingForMcq = Math.max(0, visibleCount - pagedTheory.length);
  const pagedMcqs = filteredItems.mcqMatches.slice(0, remainingForMcq);

  const groupedTheory = useMemo(() => {
    const groups: { key: string; chapter: string; section: string; broad: string; items: typeof pagedTheory }[] = [];
    const lookup = new Map<string, (typeof groups)[number]>();
    for (const entry of pagedTheory) {
      const broad = entry.item.broad || entry.item.topic || 'General Topics';
      const key = `${entry.chapterName}::${entry.item.sec}::${broad}`;
      let g = lookup.get(key);
      if (!g) {
        g = { key, chapter: entry.chapterName, section: entry.item.sec, broad, items: [] };
        lookup.set(key, g);
        groups.push(g);
      }
      g.items.push(entry);
    }
    return groups;
  }, [pagedTheory]);

  const makeTheoryRef = (q: TheoryQuestion, chapter: string): Omit<SavedQuestionRef, 'savedAt'> => ({
    id: q.id,
    kind: 'theory',
    yearId: target.yearId,
    bankId: target.bankId,
    slug: target.slug,
    subject: displaySubject,
    chapter,
    section: q.sec,
    q: q.q,
    marks: q.marks,
    tags: q.tags,
    freq: q.freq,
  });

  const makeMcqRef = (m: McqQuestion, chapter: string): Omit<SavedQuestionRef, 'savedAt'> => ({
    id: m.id,
    kind: 'mcq',
    yearId: target.yearId,
    bankId: target.bankId,
    slug: target.slug,
    subject: displaySubject,
    chapter,
    section: 'MCQ',
    q: m.q,
    tags: m.tags,
    opts: m.opts,
    note: m.note,
    freq: m.freq,
  });

  const renderStatusButton = (id: string, ref: Omit<SavedQuestionRef, 'savedAt'>) => {
    const st: MasteryStatus = getStatus(id);
    const label =
      st === 'mastered' ? 'Mastered' : st === 'revised' ? 'Revised' : 'Mark revised';
    const color =
      st === 'mastered'
        ? 'var(--mastered)'
        : st === 'revised'
          ? 'var(--revised)'
          : 'var(--ink-muted)';
    const bg =
      st === 'mastered'
        ? 'var(--mastered-soft)'
        : st === 'revised'
          ? 'var(--revised-soft)'
          : 'transparent';
    return (
      <button
        type="button"
        onClick={() => cycleStatus(id, ref)}
        className="focus-ring inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-xs font-medium transition-colors hover:opacity-85"
        style={{ color, backgroundColor: bg }}
        title="Click to cycle: Unread → Revised → Mastered"
      >
        {st === 'mastered' ? (
          <CheckmarkCircle16Filled className="h-3.5 w-3.5" />
        ) : st === 'revised' ? (
          <ArrowSyncCircle16Regular className="h-3.5 w-3.5" />
        ) : (
          <Circle16Regular className="h-3.5 w-3.5" />
        )}
        {label}
      </button>
    );
  };

  const resetFilters = () => {
    setSearch('');
    setTagFilter('all');
    setMinStars(0);
    setStatusFilter('all');
    setSection('all');
    setVisibleCount(PAGE_SIZE);
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    tagFilter !== 'all' ||
    minStars > 0 ||
    statusFilter !== 'all' ||
    section !== 'all';

  return (
    <div className="mx-auto max-w-[1380px] px-5 py-6 sm:px-8">
      {/* Compact Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-rule)' }}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
            <button
              type="button"
              onClick={onBackHome}
              className="focus-ring inline-flex cursor-pointer items-center gap-1 font-medium transition-opacity hover:opacity-75"
              style={{ color: 'var(--accent)' }}
            >
              <ArrowLeft20Regular className="h-3.5 w-3.5" />
              Archive
            </button>
            <span aria-hidden="true">·</span>
            <span>{yearMeta.short}</span>
            <span aria-hidden="true">·</span>
            <select
              aria-label="Switch question bank"
              value={target.bankId}
              onChange={(e) => {
                const nextBankId = e.target.value;
                const nextBank = yearMeta.banks.find((b) => b.id === nextBankId);
                const hasSlug = nextBank?.subjects.some((s) => s.slug === target.slug);
                onChangeTarget({
                  yearId: target.yearId,
                  bankId: nextBankId,
                  slug: hasSlug ? target.slug : (nextBank?.subjects[0]?.slug ?? target.slug),
                  chapterIndex: 0,
                  section: 'all',
                });
              }}
              className="focus-ring cursor-pointer rounded bg-transparent font-medium transition-opacity hover:opacity-80"
              style={{ color: 'var(--ink-primary)' }}
            >
              {yearMeta.banks.map((b) => (
                <option key={b.id} value={b.id} style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--ink-primary)' }}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight sm:text-3xl" style={{ color: 'var(--ink-primary)' }}>
            {displaySubject}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-mono-tab" style={{ color: 'var(--ink-muted)' }}>
            <span>{subjectTotals.total.toLocaleString()} total questions</span>
            <span aria-hidden="true">·</span>
            <span style={{ color: 'var(--revised)' }}>{subjectTotals.revised} revised</span>
            <span aria-hidden="true">·</span>
            <span style={{ color: 'var(--mastered)' }}>{subjectTotals.mastered} mastered</span>
            <span aria-hidden="true">·</span>
            <span>{Math.round(subjectTotals.pct)}% covered</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {sectionCounts.totalM > 0 && (
            <button
              type="button"
              onClick={() => onStartQuiz(target.yearId, target.bankId, target.slug, Math.max(0, chapterIndex))}
              className="focus-ring inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-rule)',
                color: 'var(--ink-primary)',
              }}
            >
              <QuizNew20Regular className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              Practice MCQs
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onOpenPrint({
                source: 'reader',
                title: displaySubject,
                subtitle: `${yearMeta.label} · ${bankMeta.label}`,
                yearId: target.yearId,
                bankId: target.bankId,
                slug: target.slug,
                chapterIndex,
                section,
                paper,
                minStars,
                onlyBookmarked: statusFilter === 'bookmarked',
              })
            }
            className="focus-ring inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-rule)',
              color: 'var(--ink-primary)',
            }}
          >
            <Print20Regular className="h-4 w-4" />
            Print view
          </button>
          <button
            type="button"
            onClick={() => setFontScale(store.prefs.fontScale >= 1.16 ? 0.94 : store.prefs.fontScale + 0.08)}
            className="focus-ring inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-mono-tab transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-rule)',
              color: 'var(--ink-primary)',
            }}
            title="Cycle reading font size"
          >
            <TextFontSize20Regular className="h-4 w-4" />
            {Math.round(store.prefs.fontScale * 100)}%
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            className="focus-ring inline-flex cursor-pointer items-center justify-center rounded-md border p-1.5 transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-rule)',
              color: 'var(--ink-primary)',
            }}
          >
            {store.prefs.theme === 'dark' ? (
              <WeatherSunny20Regular className="h-4 w-4" />
            ) : (
              <WeatherMoon20Regular className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Main Two-Column Reading Desk */}
      <div className="mt-6 grid gap-8 lg:grid-cols-[290px_minmax(0,1fr)]">
        {/* Mobile Chapter Drawer Toggle */}
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="focus-ring flex w-full cursor-pointer items-center justify-between rounded-lg border px-4 py-2.5 text-sm font-medium"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-rule)',
              color: 'var(--ink-primary)',
            }}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <List20Regular className="h-4 w-4 shrink-0" />
              {chapterIndex === -1
                ? 'All Chapters'
                : subjectData?.chapters[chapterIndex]?.name ?? 'Select chapter'}
            </span>
            <span className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
              {sidebarOpen ? 'Hide' : 'Chapters'}
            </span>
          </button>
        </div>

        {/* Left Chapter Sidebar */}
        <aside className={`${sidebarOpen ? 'block' : 'hidden'} lg:block`}>
          <div className="sticky top-22 space-y-5">
            {subjectHasPapers && (
              <div
                className="grid grid-cols-3 gap-1 rounded-lg p-1"
                style={{ backgroundColor: 'var(--bg-surface)' }}
                role="tablist"
                aria-label="Paper filter"
              >
                {(['all', '1', '2'] as const).map((p) => {
                  const active = paper === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setPaper(p);
                        setChapterIndex(-1);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className="focus-ring cursor-pointer whitespace-nowrap rounded-md py-1.5 text-xs font-medium transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                        color: active ? 'var(--ink-primary)' : 'var(--ink-muted)',
                      }}
                    >
                      {p === 'all' ? 'All Papers' : `Paper ${p === '1' ? 'I' : 'II'}`}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="max-h-[calc(100vh-11rem)] space-y-1 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => {
                  setChapterIndex(-1);
                  setVisibleCount(PAGE_SIZE);
                  setSidebarOpen(false);
                }}
                className="focus-ring flex w-full cursor-pointer items-center justify-between rounded-md px-3 py-2 text-left text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: chapterIndex === -1 ? 'var(--accent-soft)' : 'transparent',
                  color: chapterIndex === -1 ? 'var(--accent)' : 'var(--ink-secondary)',
                }}
              >
                <span>All Chapters ({visibleChapters.length})</span>
                <span className="font-mono-tab">{Math.round(subjectTotals.pct)}%</span>
              </button>

              {visibleChapters.map(({ ch, idx }) => {
                const st = chapterStats[idx];
                const active = chapterIndex === idx;
                return (
                  <button
                    key={ch.name}
                    type="button"
                    onClick={() => {
                      setChapterIndex(idx);
                      setVisibleCount(PAGE_SIZE);
                      setSidebarOpen(false);
                    }}
                    className="focus-ring block w-full cursor-pointer rounded-md px-3 py-2.5 text-left transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                      color: active ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className={`text-xs leading-snug ${active ? 'font-semibold' : 'font-medium'}`}>
                        {ch.name}
                      </span>
                      <span className="font-mono-tab shrink-0 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                        {st?.total ?? 0}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border-rule)' }}>
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${Math.min(100, st?.pct ?? 0)}%`,
                          backgroundColor:
                            st && st.mastered > 0 && st.mastered === st.total
                              ? 'var(--mastered)'
                              : 'var(--accent)',
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Reading Canvas */}
        <section className="min-w-0">
          {/* Search + Section Tabs + Filter Row */}
          <div className="space-y-3 pb-5 border-b" style={{ borderColor: 'var(--border-rule)' }}>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search20Regular
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--ink-muted)' }}
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder="Search question text, broad topic, or exam tag..."
                  className="focus-ring w-full rounded-lg border py-2 pl-9 pr-8 text-sm transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-rule)',
                    color: 'var(--ink-primary)',
                  }}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="focus-ring absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-0.5"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <Dismiss20Regular className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by mastery status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as StatusFilter);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="focus-ring cursor-pointer rounded-lg border px-3 py-2 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-rule)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <option value="all">Status: All</option>
                  <option value="unread">Unread</option>
                  <option value="revised">Revised</option>
                  <option value="mastered">Mastered</option>
                  <option value="bookmarked">Bookmarked</option>
                </select>

                <select
                  aria-label="Filter by exam tag"
                  value={tagFilter}
                  onChange={(e) => {
                    setTagFilter(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="focus-ring max-w-[160px] cursor-pointer rounded-lg border px-3 py-2 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-rule)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <option value="all">Exam: All</option>
                  {availableTags.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>

                {bankMeta.isCombined && (
                  <select
                    aria-label="Filter by high-yield stars"
                    value={minStars}
                    onChange={(e) => {
                      setMinStars(Number(e.target.value));
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className="focus-ring cursor-pointer rounded-lg border px-3 py-2 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-rule)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <option value={0}>Yield: All</option>
                    <option value={1}>1+ Star</option>
                    <option value={2}>2+ Stars</option>
                    <option value={3}>3 Stars only</option>
                  </select>
                )}
              </div>
            </div>

            {/* Section Segmented Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 rounded-lg p-1" style={{ backgroundColor: 'var(--bg-surface)' }}>
                <button
                  type="button"
                  onClick={() => { setSection('all'); setVisibleCount(PAGE_SIZE); }}
                  className="focus-ring cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: section === 'all' ? 'var(--bg-elevated)' : 'transparent',
                    color: section === 'all' ? 'var(--ink-primary)' : 'var(--ink-muted)',
                  }}
                >
                  All <span className="font-mono-tab ml-1 opacity-70">{sectionCounts.all}</span>
                </button>
                {[...sectionCounts.map.entries()].map(([secName, cnt]) => (
                  <button
                    key={secName}
                    type="button"
                    onClick={() => { setSection(secName); setVisibleCount(PAGE_SIZE); }}
                    className="focus-ring cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: section === secName ? 'var(--bg-elevated)' : 'transparent',
                      color: section === secName ? 'var(--ink-primary)' : 'var(--ink-muted)',
                    }}
                  >
                    {getSectionDisplayLabel(secName)}{' '}
                    <span className="font-mono-tab ml-1 opacity-70">{cnt}</span>
                  </button>
                ))}
                {sectionCounts.totalM > 0 && (
                  <button
                    type="button"
                    onClick={() => { setSection('MCQ'); setVisibleCount(PAGE_SIZE); }}
                    className="focus-ring cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: section === 'MCQ' ? 'var(--bg-elevated)' : 'transparent',
                      color: section === 'MCQ' ? 'var(--ink-primary)' : 'var(--ink-muted)',
                    }}
                  >
                    MCQ <span className="font-mono-tab ml-1 opacity-70">{sectionCounts.totalM}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs font-mono-tab" style={{ color: 'var(--ink-muted)' }}>
                <span>{filteredItems.total.toLocaleString()} shown</span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="focus-ring inline-flex cursor-pointer items-center gap-1 font-sans font-medium"
                    style={{ color: 'var(--accent)' }}
                  >
                    <Filter20Regular className="h-3.5 w-3.5" />
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Content States */}
          {loading ? (
            <div className="space-y-4 py-10">
              {[0, 1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-lg animate-pulse"
                  style={{ backgroundColor: 'var(--bg-surface)' }}
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-lg border p-10 text-center mt-6" style={{ borderColor: 'var(--border-rule)', backgroundColor: 'var(--bg-surface)' }}>
              <p className="text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>{error}</p>
              <button
                type="button"
                onClick={onBackHome}
                className="focus-ring mt-4 cursor-pointer rounded-md px-4 py-2 text-xs font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Return to Archive
              </button>
            </div>
          ) : filteredItems.total === 0 ? (
            <div className="rounded-lg border p-12 text-center mt-6" style={{ borderColor: 'var(--border-rule)', backgroundColor: 'var(--bg-surface)' }}>
              <p className="font-display text-xl font-medium" style={{ color: 'var(--ink-primary)' }}>
                No matching questions
              </p>
              <p className="mt-1.5 text-sm" style={{ color: 'var(--ink-muted)' }}>
                Try clearing a filter, switching chapters, or broadening your search term.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="focus-ring mt-4 cursor-pointer rounded-md px-4 py-2 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="mt-6 space-y-10">
              {/* Theory Grouped by Broad Topic */}
              {groupedTheory.map((group) => (
                <div key={group.key}>
                  <div className="border-b pb-2" style={{ borderColor: 'var(--border-strong)' }}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="font-display text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
                        {group.broad}
                      </h2>
                      <span className="text-xs font-mono-tab" style={{ color: 'var(--ink-muted)' }}>
                        {group.chapter} · {getSectionDisplayLabel(group.section)}
                      </span>
                    </div>
                  </div>

                  <ul className="divide-y" style={{ borderColor: 'var(--border-rule)' }}>
                    {group.items.map(({ item: q, chapterName, stars }, idx) => {
                      const saved = isBookmarked(q.id);
                      const lists = getListsContaining(q.id);
                      const qRef = makeTheoryRef(q, chapterName);
                      const st = getStatus(q.id);
                      return (
                        <li
                          key={q.uid}
                          className="py-4 transition-colors"
                          style={{
                            borderColor: 'var(--border-rule)',
                            opacity: st === 'mastered' ? 0.78 : 1,
                          }}
                        >
                          <div className="flex items-start gap-3">
                            <span className="font-mono-tab mt-1 w-6 shrink-0 text-xs" style={{ color: 'var(--ink-muted)' }}>
                              {idx + 1}.
                            </span>
                            <div className="min-w-0 flex-1 max-w-[74ch]">
                              <p
                                className="reader-prose font-normal"
                                style={{ color: 'var(--ink-primary)' }}
                              >
                                {q.q}
                              </p>
                              {/* Zero-pill quiet metadata line */}
                              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                                {stars > 0 && <YieldStars count={stars} />}
                                {q.marks != null && (
                                  <span className="font-mono-tab font-medium" style={{ color: 'var(--ink-secondary)' }}>
                                    {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                                  </span>
                                )}
                                {q.freq && q.freq > 1 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-tab">Asked {q.freq}×</span>
                                  </>
                                )}
                                {q.tags.length > 0 && (
                                  <>
                                    {(q.marks != null || (q.freq && q.freq > 1)) && <span aria-hidden="true">·</span>}
                                    <span className="font-mono-tab">{q.tags.slice(0, 6).join(' · ')}{q.tags.length > 6 ? ` · +${q.tags.length - 6}` : ''}</span>
                                  </>
                                )}
                                {q.diff && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{q.diff}</span>
                                  </>
                                )}
                                {lists.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span style={{ color: 'var(--accent)' }}>
                                      In {lists.map((l) => l.name).join(', ')}
                                    </span>
                                  </>
                                )}
                              </div>

                              {/* Inline actions */}
                              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                {renderStatusButton(q.id, qRef)}
                                <button
                                  type="button"
                                  onClick={() => toggleBookmark(qRef)}
                                  className="focus-ring inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-xs font-medium transition-colors hover:opacity-80"
                                  style={{
                                    color: saved ? 'var(--accent)' : 'var(--ink-muted)',
                                    backgroundColor: saved ? 'var(--accent-soft)' : 'transparent',
                                  }}
                                >
                                  {saved ? (
                                    <Bookmark16Filled className="h-3.5 w-3.5" />
                                  ) : (
                                    <Bookmark16Regular className="h-3.5 w-3.5" />
                                  )}
                                  {saved ? 'Bookmarked' : 'Bookmark'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenListPicker(qRef)}
                                  className="focus-ring inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-xs font-medium transition-colors hover:opacity-80"
                                  style={{ color: 'var(--ink-muted)' }}
                                >
                                  <FolderAdd20Regular className="h-3.5 w-3.5" />
                                  Add to list
                                </button>
                                {st !== 'unread' && (
                                  <button
                                    type="button"
                                    onClick={() => setStatus(q.id, st === 'mastered' ? 'revised' : 'mastered')}
                                    className="focus-ring cursor-pointer rounded px-2 py-1 text-xs transition-opacity hover:opacity-75"
                                    style={{ color: 'var(--ink-muted)' }}
                                  >
                                    {st === 'mastered' ? 'Set Revised' : 'Set Mastered'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}

              {/* MCQs Section */}
              {pagedMcqs.length > 0 && (
                <div>
                  <div className="border-b pb-2" style={{ borderColor: 'var(--border-strong)' }}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="font-display text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
                        Multiple Choice Questions
                      </h2>
                      <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        No source answer key · click an option to save your personal key
                      </span>
                    </div>
                  </div>

                  <ul className="divide-y" style={{ borderColor: 'var(--border-rule)' }}>
                    {pagedMcqs.map(({ item: m, chapterName, stars }, idx) => {
                      const saved = isBookmarked(m.id);
                      const keyedIdx = store.mcqKeys[m.id];
                      const mRef = makeMcqRef(m, chapterName);
                      return (
                        <li key={m.uid} className="py-5" style={{ borderColor: 'var(--border-rule)' }}>
                          <div className="flex items-start gap-3">
                            <span className="font-mono-tab mt-1 w-6 shrink-0 text-xs" style={{ color: 'var(--ink-muted)' }}>
                              {idx + 1}.
                            </span>
                            <div className="min-w-0 flex-1 max-w-[74ch]">
                              <p className="reader-prose font-medium" style={{ color: 'var(--ink-primary)' }}>
                                {m.q}
                              </p>

                              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                {m.opts.map((opt, oi) => {
                                  const isKey = keyedIdx === oi;
                                  return (
                                    <button
                                      key={oi}
                                      type="button"
                                      onClick={() => setMcqKey(m.id, isKey ? null : oi)}
                                      className="focus-ring flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition-colors"
                                      style={{
                                        backgroundColor: isKey ? 'var(--mastered-soft)' : 'var(--bg-surface)',
                                        borderColor: isKey ? 'var(--mastered)' : 'var(--border-rule)',
                                        color: 'var(--ink-primary)',
                                      }}
                                      title="Click to save or clear as your personal verified answer key"
                                    >
                                      <span
                                        className="font-mono-tab mt-0.5 shrink-0 text-xs font-semibold"
                                        style={{ color: isKey ? 'var(--mastered)' : 'var(--ink-muted)' }}
                                      >
                                        {String.fromCharCode(65 + oi)}.
                                      </span>
                                      <span className="leading-snug">{opt}</span>
                                      {isKey && (
                                        <Key20Regular
                                          className="ml-auto mt-0.5 h-3.5 w-3.5 shrink-0"
                                          style={{ color: 'var(--mastered)' }}
                                        />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>

                              {m.note && (
                                <div
                                  className="mt-3 flex items-start gap-2 rounded-md border px-3 py-2 text-xs"
                                  style={{
                                    backgroundColor: 'var(--star-soft)',
                                    borderColor: 'var(--border-rule)',
                                    color: 'var(--ink-primary)',
                                  }}
                                >
                                  <Info20Regular className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--star)' }} />
                                  <span>{m.note}</span>
                                </div>
                              )}

                              <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                                {stars > 0 && <YieldStars count={stars} />}
                                <span className="font-mono-tab">{chapterName}</span>
                                {m.tags.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-tab">{m.tags.slice(0, 6).join(' · ')}</span>
                                  </>
                                )}
                                {keyedIdx !== undefined && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span style={{ color: 'var(--mastered)' }}>
                                      Key: {String.fromCharCode(65 + keyedIdx)}
                                    </span>
                                  </>
                                )}
                              </div>

                              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                {renderStatusButton(m.id, mRef)}
                                <button
                                  type="button"
                                  onClick={() => toggleBookmark(mRef)}
                                  className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors hover:opacity-80"
                                  style={{
                                    color: saved ? 'var(--accent)' : 'var(--ink-muted)',
                                    backgroundColor: saved ? 'var(--accent-soft)' : 'transparent',
                                  }}
                                >
                                  {saved ? (
                                    <Bookmark16Filled className="h-3.5 w-3.5" />
                                  ) : (
                                    <Bookmark16Regular className="h-3.5 w-3.5" />
                                  )}
                                  {saved ? 'Bookmarked' : 'Bookmark'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenListPicker(mRef)}
                                  className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors hover:opacity-80"
                                  style={{ color: 'var(--ink-muted)' }}
                                >
                                  <FolderAdd20Regular className="h-3.5 w-3.5" />
                                  Add to list
                                </button>
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Load More Pagination */}
              {visibleCount < filteredItems.total && (
                <div className="flex flex-col items-center gap-2 pt-4">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((v) => v + PAGE_SIZE)}
                    className="focus-ring cursor-pointer rounded-md border px-6 py-2.5 text-sm font-medium transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    Show next {Math.min(PAGE_SIZE, filteredItems.total - visibleCount)} questions
                  </button>
                  <span className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
                    Showing {Math.min(visibleCount, filteredItems.total)} of {filteredItems.total.toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
