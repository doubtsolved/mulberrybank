import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight20Regular, YieldStars } from '../components/Icons';
import { loadAnalytics, starsFor, usesNewSections } from '../lib/data';
import type { AnalyticsData, Manifest, ReaderTarget, YearId } from '../types';

interface AnalyticsViewProps {
  manifest: Manifest;
  onOpenReader: (target: ReaderTarget) => void;
}

const SECTION_MAP_2026: Record<string, string> = {
  'Long Questions': 'Long Essay Questions',
  'Short Answer': 'Short Notes / SAQ',
  'Short Notes': 'Short Notes / SAQ',
  'Explain Why': 'Reasoning',
  MCQ: 'MCQ',
};

const SECTION_COLS = [
  { label: 'Long', sec: 'Long Questions' },
  { label: 'SAQ', sec: 'Short Answer' },
  { label: 'Short Notes', sec: 'Short Notes' },
  { label: 'Explain Why', sec: 'Explain Why' },
  { label: 'MCQ', sec: 'MCQ' },
];

export function AnalyticsView({ manifest, onOpenReader }: AnalyticsViewProps) {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [yearId, setYearId] = useState<YearId>('final');
  const [slug, setSlug] = useState<string>('medicine');
  const [minStars, setMinStars] = useState<number>(0);

  useEffect(() => {
    let active = true;
    loadAnalytics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Unable to load analytics.');
      });
    return () => {
      active = false;
    };
  }, []);

  const subjects = useMemo(() => {
    if (!data) return [];
    const map = data[yearId] ?? {};
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [data, yearId]);

  useEffect(() => {
    if (subjects.length > 0 && !subjects.some((s) => s.slug === slug)) {
      setSlug(subjects[0].slug);
    }
  }, [subjects, slug]);

  const activeSubject = useMemo(
    () => subjects.find((s) => s.slug === slug) ?? subjects[0] ?? null,
    [subjects, slug]
  );

  // Max value in heatmap matrix for normalized color intensity
  const maxCellValue = useMemo(() => {
    if (!activeSubject) return 1;
    let m = 1;
    for (const ch of activeSubject.chapters) {
      for (const v of ch.sections) {
        if (v > m) m = v;
      }
    }
    return m;
  }, [activeSubject]);

  // Flatten top topics across chapters ranked by repeat frequency
  const rankedTopics = useMemo(() => {
    if (!activeSubject) return [];
    const list: {
      title: string;
      freq: number;
      stars: number;
      chapterName: string;
      chapterIndex: number;
      tags: string[];
      sections: string[];
    }[] = [];
    activeSubject.chapters.forEach((ch, ci) => {
      for (const t of ch.topTopics) {
        const stars = starsFor(t.freq, activeSubject.total);
        if (minStars > 0 && stars < minStars) continue;
        list.push({
          title: t.title,
          freq: t.freq,
          stars,
          chapterName: ch.name,
          chapterIndex: ci,
          tags: t.tags,
          sections: t.sections,
        });
      }
    });
    return list.sort((a, b) => b.freq - a.freq).slice(0, 60);
  }, [activeSubject, minStars]);

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-12 text-center">
        <p className="text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1380px] px-5 py-8 sm:px-8 sm:py-10 animate-settle">
      <header className="flex flex-col gap-5 border-b pb-6 lg:flex-row lg:items-end lg:justify-between" style={{ borderColor: 'var(--border-rule)' }}>
        <div className="max-w-2xl">
          <p className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
            Combined Archive Frequency · Click any heatmap cell to open questions
          </p>
          <h1 className="font-display mt-1.5 text-3xl font-semibold tracking-tight sm:text-4xl" style={{ color: 'var(--ink-primary)' }}>
            High-Yield Heatmaps &amp; Repeat Topics
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select year"
            value={yearId}
            onChange={(e) => setYearId(e.target.value as YearId)}
            className="focus-ring cursor-pointer rounded-lg border px-3 py-2 text-xs font-medium"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
          >
            {manifest.years.map((y) => (
              <option key={y.id} value={y.id}>{y.label}</option>
            ))}
          </select>

          <select
            aria-label="Select subject"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="focus-ring cursor-pointer rounded-lg border px-3 py-2 text-xs font-medium"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
          >
            {subjects.map((s) => (
              <option key={s.slug} value={s.slug}>
                {manifest.subjectMeta[s.slug]?.display ?? s.subject} ({s.total.toLocaleString()})
              </option>
            ))}
          </select>
        </div>
      </header>

      {!activeSubject ? (
        <div className="py-16 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
          Loading analytics matrix...
        </div>
      ) : (
        <div className="mt-8 space-y-12">
          {/* Chapter × Section Heatmap Table */}
          <section>
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
              <h2 className="font-display text-2xl font-semibold">
                {manifest.subjectMeta[activeSubject.slug]?.display ?? activeSubject.subject} — Chapter Density Matrix
              </h2>
              <span className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
                {activeSubject.total.toLocaleString()} combined occurrences · {activeSubject.chapters.length} chapters
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border-rule)', backgroundColor: 'var(--bg-elevated)' }}>
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-rule)', backgroundColor: 'var(--bg-surface)' }}>
                    <th className="py-3 pl-4 pr-3 font-semibold" style={{ color: 'var(--ink-secondary)' }}>Chapter</th>
                    <th className="px-3 py-3 text-right font-semibold" style={{ color: 'var(--ink-secondary)' }}>Total</th>
                    {SECTION_COLS.map((c) => (
                      <th key={c.label} className="px-2 py-3 text-center font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-rule)' }}>
                  {activeSubject.chapters.map((ch, ci) => (
                    <tr key={ch.name} className="transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                      <td className="py-2.5 pl-4 pr-3">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenReader({
                              yearId,
                              bankId: 'combined',
                              slug: activeSubject.slug,
                              chapterIndex: ci,
                              section: 'all',
                            })
                          }
                          className="focus-ring cursor-pointer text-left text-xs font-medium hover:underline"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {ch.name}
                        </button>
                      </td>
                      <td className="font-mono-tab px-3 py-2.5 text-right font-semibold" style={{ color: 'var(--ink-primary)' }}>
                        {ch.total}
                      </td>
                      {SECTION_COLS.map((col, si) => {
                        const val = ch.sections[si] ?? 0;
                        const ratio = val / maxCellValue;
                        const alpha = val === 0 ? 0 : 0.1 + ratio * 0.65;
                        const highContrast = ratio > 0.55;
                        return (
                          <td key={col.label} className="p-1 text-center">
                            {val > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenReader({
                                    yearId,
                                    bankId: 'combined',
                                    slug: activeSubject.slug,
                                    chapterIndex: ci,
                                    section: usesNewSections(yearId, 'combined')
                                      ? (SECTION_MAP_2026[col.sec] ?? col.sec)
                                      : col.sec,
                                  })
                                }
                                title={`Open ${ch.name} · ${col.label} (${val})`}
                                className="focus-ring font-mono-tab w-full cursor-pointer rounded py-2 text-xs font-medium transition-opacity hover:opacity-80"
                                style={{
                                  backgroundColor: `color-mix(in srgb, var(--accent) ${Math.round(alpha * 100)}%, transparent)`,
                                  color: highContrast ? 'var(--accent-ink)' : 'var(--ink-primary)',
                                }}
                              >
                                {val}
                              </button>
                            ) : (
                              <span className="font-mono-tab block py-2 opacity-25">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Top Repeated Topics Ranked List */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border-strong)' }}>
              <div>
                <h2 className="font-display text-2xl font-semibold">Most Repeated Exam Topics</h2>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Ranked by repeat frequency across WBUHS PYQs and semester compilations.
                </p>
              </div>
              <div className="inline-flex gap-1 rounded-lg p-1" style={{ backgroundColor: 'var(--bg-surface)' }}>
                {[
                  { v: 0, l: 'All' },
                  { v: 1, l: '1+ Star' },
                  { v: 2, l: '2+ Stars' },
                  { v: 3, l: '3 Stars' },
                ].map((opt) => (
                  <button
                    key={opt.v}
                    type="button"
                    onClick={() => setMinStars(opt.v)}
                    className="focus-ring cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: minStars === opt.v ? 'var(--bg-elevated)' : 'transparent',
                      color: minStars === opt.v ? 'var(--ink-primary)' : 'var(--ink-muted)',
                    }}
                  >
                    {opt.l}
                  </button>
                ))}
              </div>
            </div>

            <ul className="divide-y" style={{ borderColor: 'var(--border-rule)' }}>
              {rankedTopics.map((t, idx) => (
                <li key={`${t.chapterIndex}-${t.title}-${idx}`} className="py-4" style={{ borderColor: 'var(--border-rule)' }}>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
                          {idx + 1}.
                        </span>
                        <span className="text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                          {t.title}
                        </span>
                        <YieldStars count={t.stars} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                        <span className="font-mono-tab font-medium" style={{ color: 'var(--ink-secondary)' }}>
                          Asked {t.freq}×
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{t.chapterName}</span>
                        {t.tags.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tab">
                              {t.tags.slice(0, 6).join(' · ')}{t.tags.length > 6 ? ` · +${t.tags.length - 6}` : ''}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const searchStem = t.title.split('—')[0].split('/')[0].trim();
                        onOpenReader({
                          yearId,
                          bankId: 'combined',
                          slug: activeSubject.slug,
                          chapterIndex: t.chapterIndex,
                          search: searchStem,
                        });
                      }}
                      className="focus-ring inline-flex cursor-pointer items-center gap-1 whitespace-nowrap shrink-0 self-start rounded px-2.5 py-1.5 text-xs font-medium sm:self-center"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--accent)',
                      }}
                    >
                      Open questions
                      <ArrowRight20Regular className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
