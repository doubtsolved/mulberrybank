import React, { useMemo, useState } from 'react';
import {
  ArrowRight20Regular,
  Bookmark20Regular,
  CheckmarkCircle20Regular,
  DataBarVertical20Regular,
  Key20Regular,
  QuizNew20Regular,
  SubjectIcon,
  TextFontSize20Regular,
  WeatherMoon20Regular,
  WeatherSunny20Regular,
  YearIcon,
} from '../components/Icons';
import { useStudyStore } from '../context/StudyStore';
import type { Manifest, ReaderTarget, RouteView, YearId } from '../types';

interface HomeViewProps {
  manifest: Manifest;
  onOpenReader: (target: ReaderTarget) => void;
  onNavigate: (view: RouteView) => void;
}

export function HomeView({ manifest, onOpenReader, onNavigate }: HomeViewProps) {
  const { store, counts, toggleTheme, setFontScale } = useStudyStore();
  const [activeBanks, setActiveBanks] = useState<Record<YearId, string>>({
    final: 'combined',
    part1: 'combined',
    year2: 'combined',
    year1: 'combined',
  });

  const resumeLabel = useMemo(() => {
    const loc = store.lastOpened;
    if (!loc) return null;
    const year = manifest.years.find((y) => y.id === loc.yearId);
    const bank = year?.banks.find((b) => b.id === loc.bankId);
    const meta = manifest.subjectMeta[loc.slug];
    if (!year || !bank || !meta) return null;
    return {
      year: year.short,
      bank: bank.label,
      subject: meta.display,
      loc,
    };
  }, [store.lastOpened, manifest]);

  return (
    <div className="mx-auto max-w-[1380px] px-5 py-8 sm:px-8 sm:py-12 animate-settle">
      {/* Editorial Masthead + Utility Strip */}
      <section className="flex flex-col gap-6 border-b pb-8 lg:flex-row lg:items-end lg:justify-between" style={{ borderColor: 'var(--border-rule)' }}>
        <div className="max-w-2xl">
          <p className="font-mono-tab text-xs tracking-wide" style={{ color: 'var(--ink-muted)' }}>
            West Bengal University of Health Sciences Archive · 4 Years · 14 Disciplines
          </p>
          <h1
            className="font-display mt-2.5 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl"
            style={{ color: 'var(--ink-primary)', textWrap: 'balance' }}
          >
            MBBS Question Archive &amp; Revision Desk
          </h1>
          <p className="mt-3 text-base leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Fast, paper-calm reading across{' '}
            <span className="font-mono-tab font-medium">{manifest.totals.theory.toLocaleString()}</span>{' '}
            theory questions and{' '}
            <span className="font-mono-tab font-medium">{manifest.totals.mcqs.toLocaleString()}</span>{' '}
            MCQs—indexed by broad topic, repeat frequency, exam year, and personal mastery.
          </p>
        </div>

        {/* Desk Preferences: Light/Dark & Reading Scale */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            className="inline-flex items-center gap-1 rounded-md border p-1"
            style={{ borderColor: 'var(--border-rule)', backgroundColor: 'var(--bg-surface)' }}
            role="group"
            aria-label="Reading text size"
          >
            <TextFontSize20Regular className="ml-1.5 mr-1 h-4 w-4" style={{ color: 'var(--ink-muted)' }} />
            <button
              type="button"
              onClick={() => setFontScale(store.prefs.fontScale - 0.06)}
              className="focus-ring cursor-pointer rounded px-2 py-1 font-mono-tab text-xs font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Decrease reading font size"
            >
              A-
            </button>
            <span className="font-mono-tab min-w-[3rem] text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
              {Math.round(store.prefs.fontScale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setFontScale(store.prefs.fontScale + 0.06)}
              className="focus-ring cursor-pointer rounded px-2 py-1 font-mono-tab text-xs font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Increase reading font size"
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="focus-ring inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border px-3.5 py-2 text-xs font-medium transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-rule)',
              color: 'var(--ink-primary)',
            }}
          >
            {store.prefs.theme === 'dark' ? (
              <>
                <WeatherSunny20Regular className="h-4 w-4" />
                Paper Light
              </>
            ) : (
              <>
                <WeatherMoon20Regular className="h-4 w-4" />
                Night Desk
              </>
            )}
          </button>
        </div>
      </section>

      {/* Resume Reading Ribbon (if available) */}
      {resumeLabel && (
        <section
          className="mt-6 flex flex-col gap-3 rounded-lg border px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border-rule)',
          }}
        >
          <div className="min-w-0">
            <div className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
              Continue where you stopped
            </div>
            <div className="mt-0.5 truncate text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              {resumeLabel.subject}{' '}
              <span className="font-normal" style={{ color: 'var(--ink-muted)' }}>
                · {resumeLabel.year} · {resumeLabel.bank}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenReader({
                yearId: resumeLabel.loc.yearId,
                bankId: resumeLabel.loc.bankId,
                slug: resumeLabel.loc.slug,
                chapterIndex: resumeLabel.loc.chapterIndex,
                section: resumeLabel.loc.section,
              })
            }
            className="focus-ring inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-4 py-2 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-ink)',
            }}
          >
            Resume Reading
            <ArrowRight20Regular className="h-4 w-4" />
          </button>
        </section>
      )}

      {/* Synced Personal Study Summary Strip */}
      <section
        className="mt-6 grid grid-cols-2 divide-y border-y sm:grid-cols-4 sm:divide-x sm:divide-y-0"
        style={{ borderColor: 'var(--border-rule)' }}
      >
        <div className="flex items-center justify-between gap-3 py-4 pr-4 sm:px-5 first:sm:pl-0">
          <div>
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>Mastered</div>
            <div className="font-mono-tab mt-0.5 text-xl font-semibold" style={{ color: 'var(--mastered)' }}>
              {counts.mastered.toLocaleString()}
            </div>
          </div>
          <CheckmarkCircle20Regular className="h-5 w-5" style={{ color: 'var(--mastered)' }} />
        </div>
        <div className="flex items-center justify-between gap-3 py-4 pl-4 sm:px-5" style={{ borderColor: 'var(--border-rule)' }}>
          <div>
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>Revised</div>
            <div className="font-mono-tab mt-0.5 text-xl font-semibold" style={{ color: 'var(--revised)' }}>
              {counts.revised.toLocaleString()}
            </div>
          </div>
          <DataBarVertical20Regular className="h-5 w-5" style={{ color: 'var(--revised)' }} />
        </div>
        <button
          type="button"
          onClick={() => onNavigate('lists')}
          className="focus-ring flex cursor-pointer items-center justify-between gap-3 py-4 pr-4 text-left transition-opacity hover:opacity-75 sm:px-5"
          style={{ borderColor: 'var(--border-rule)' }}
        >
          <div>
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>Bookmarked</div>
            <div className="font-mono-tab mt-0.5 text-xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
              {counts.bookmarked.toLocaleString()}
            </div>
          </div>
          <Bookmark20Regular className="h-5 w-5" style={{ color: 'var(--ink-muted)' }} />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('quiz')}
          className="focus-ring flex cursor-pointer items-center justify-between gap-3 py-4 pl-4 text-left transition-opacity hover:opacity-75 sm:px-5 last:sm:pr-0"
          style={{ borderColor: 'var(--border-rule)' }}
        >
          <div>
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>Keyed MCQs</div>
            <div className="font-mono-tab mt-0.5 text-xl font-semibold" style={{ color: 'var(--star)' }}>
              {counts.keyedMcqs.toLocaleString()}
            </div>
          </div>
          <Key20Regular className="h-5 w-5" style={{ color: 'var(--star)' }} />
        </button>
      </section>

      {/* 4 Academic Year Shelves */}
      <section className="mt-10 grid gap-8 lg:grid-cols-2">
        {manifest.years.map((year) => {
          const selectedBankId = activeBanks[year.id] ?? 'combined';
          const bank = year.banks.find((b) => b.id === selectedBankId) ?? year.banks[0];
          const bankTotal = bank.theory + bank.mcqs;

          return (
            <article
              key={year.id}
              className="flex flex-col rounded-xl border p-6 transition-colors"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-rule)',
              }}
            >
              {/* Year header */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-rule)',
                      color: 'var(--accent)',
                    }}
                  >
                    <YearIcon yearId={year.id} className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-2xl font-semibold leading-tight" style={{ color: 'var(--ink-primary)' }}>
                      {year.label}
                    </h2>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {year.prof} · {year.subjectsLine}
                    </p>
                  </div>
                </div>
                <span className="font-mono-tab whitespace-nowrap text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                  {bankTotal.toLocaleString()} Qs
                </span>
              </div>

              {/* Interactive bank segmented tabs */}
              <div
                className="mt-5 flex flex-wrap gap-1 rounded-lg p-1"
                style={{ backgroundColor: 'var(--bg-surface)' }}
                role="tablist"
                aria-label={`${year.label} question banks`}
              >
                {year.banks.map((b) => {
                  const active = b.id === bank.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveBanks((prev) => ({ ...prev, [year.id]: b.id }))}
                      className="focus-ring cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                        color: active ? 'var(--ink-primary)' : 'var(--ink-muted)',
                        boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                      }}
                    >
                      {b.isCombined ? 'Combined' : b.label}
                    </button>
                  );
                })}
              </div>

              <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                {bank.desc}
                {bank.theory > 0 && ` · ${bank.theory.toLocaleString()} theory`}
                {bank.mcqs > 0 && ` · ${bank.mcqs.toLocaleString()} MCQs`}
              </p>

              {/* Subjects index list */}
              <div className="mt-4 divide-y border-t" style={{ borderColor: 'var(--border-rule)' }}>
                {bank.subjects.map((subj) => {
                  const display = manifest.subjectMeta[subj.slug]?.display || subj.subject;
                  return (
                    <button
                      key={subj.slug}
                      type="button"
                      onClick={() =>
                        onOpenReader({
                          yearId: year.id,
                          bankId: bank.id,
                          slug: subj.slug,
                          chapterIndex: 0,
                          section: 'all',
                        })
                      }
                      className="focus-ring group flex w-full cursor-pointer items-center justify-between gap-3 py-3 text-left transition-colors hover:opacity-80"
                      style={{ borderColor: 'var(--border-rule)' }}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <SubjectIcon
                          slug={subj.slug}
                          className="h-4.5 w-4.5 shrink-0"
                        />
                        <span className="truncate text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                          {display}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
                          {subj.chapterCount} ch · {subj.theoryCount.toLocaleString()} T
                          {subj.mcqCount > 0 ? ` · ${subj.mcqCount.toLocaleString()} M` : ''}
                        </span>
                        <ArrowRight20Regular
                          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                          style={{ color: 'var(--ink-muted)' }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {year.id === 'part1' && bank.id === 'combined' && (
                <p className="mt-3 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Note: Combined ENT and Ophthalmology archives are grouped under Final Year.
                </p>
              )}
            </article>
          );
        })}
      </section>

      {/* Quiet secondary study tool launchers */}
      <section className="mt-12 grid gap-4 border-t pt-8 sm:grid-cols-3" style={{ borderColor: 'var(--border-rule)' }}>
        <button
          type="button"
          onClick={() => onNavigate('quiz')}
          className="focus-ring flex cursor-pointer items-start gap-3.5 rounded-lg p-4 text-left transition-colors"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          <QuizNew20Regular className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--accent)' }} />
          <div>
            <div className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>Interactive MCQ Quiz</div>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              Practice with timer, option elimination, official errata notes, and personal answer keys.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="focus-ring flex cursor-pointer items-start gap-3.5 rounded-lg p-4 text-left transition-colors"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          <DataBarVertical20Regular className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--accent)' }} />
          <div>
            <div className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>High-Yield Heatmaps</div>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              Inspect chapter-by-section density and jump straight into the most repeated exam topics.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('lists')}
          className="focus-ring flex cursor-pointer items-start gap-3.5 rounded-lg p-4 text-left transition-colors"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          <Bookmark20Regular className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--accent)' }} />
          <div>
            <div className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>Custom Revision Lists</div>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              Curate viva lists, track completion, and export or restore your local device backup.
            </p>
          </div>
        </button>
      </section>
    </div>
  );
}
