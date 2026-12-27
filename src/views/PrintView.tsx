import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft20Regular, Print20Regular } from '../components/Icons';
import { chapterInPaper, loadSubjectFromBank, starsFor } from '../lib/data';
import { useStudyStore } from '../context/StudyStore';
import type { Manifest, PrintTarget, SavedQuestionRef, YearId } from '../types';

interface PrintViewProps {
  manifest: Manifest;
  target: PrintTarget | null;
  onBack: () => void;
}

interface SheetItem {
  id: string;
  chapter: string;
  section: string;
  broad: string;
  q: string;
  marks?: number | null;
  tags: string[];
  opts?: string[];
  note?: string | null;
  freq?: number;
}

export function PrintView({ manifest, target, onBack }: PrintViewProps) {
  const { store } = useStudyStore();

  const [source, setSource] = useState<'bookmarks' | 'list' | 'reader'>(
    target?.source ?? (Object.keys(store.bookmarks).length > 0 ? 'bookmarks' : 'reader')
  );
  const [listId, setListId] = useState<string>(target?.listId ?? store.lists[0]?.id ?? '');
  const [yearId, setYearId] = useState<YearId>(target?.yearId ?? 'final');
  const [bankId, setBankId] = useState<string>(target?.bankId ?? 'combined');
  const [slug, setSlug] = useState<string>(target?.slug ?? 'medicine');
  const [chapterIndex, setChapterIndex] = useState<number>(target?.chapterIndex ?? 0);
  const [minStars, setMinStars] = useState<number>(target?.minStars ?? 0);

  const [sheetTitle, setSheetTitle] = useState<string>(target?.title ?? 'MBBS Revision Sheet');
  const [sheetSubtitle, setSheetSubtitle] = useState<string>(
    target?.subtitle ?? `Prepared ${new Date().toLocaleDateString()}`
  );
  const [showMarks, setShowMarks] = useState(true);
  const [showTags, setShowTags] = useState(true);
  const [showCheckboxes, setShowCheckboxes] = useState(true);
  const [showWritingLines, setShowWritingLines] = useState(false);
  const [includeMcqs, setIncludeMcqs] = useState(true);
  const [density, setDensity] = useState<'compact' | 'normal' | 'spacious'>('normal');

  const [readerItems, setReaderItems] = useState<SheetItem[]>([]);
  const [chapterNames, setChapterNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const yearMeta = useMemo(
    () => manifest.years.find((y) => y.id === yearId) ?? manifest.years[0],
    [manifest, yearId]
  );
  const bankMeta = useMemo(
    () => yearMeta.banks.find((b) => b.id === bankId) ?? yearMeta.banks[0],
    [yearMeta, bankId]
  );

  // Keep bankId & slug valid when yearId changes
  useEffect(() => {
    const validBank = yearMeta.banks.some((b) => b.id === bankId) ? bankId : yearMeta.banks[0].id;
    if (validBank !== bankId) setBankId(validBank);
    const activeBank = yearMeta.banks.find((b) => b.id === validBank) ?? yearMeta.banks[0];
    if (activeBank.subjects.length > 0 && !activeBank.subjects.some((s) => s.slug === slug)) {
      setSlug(activeBank.subjects[0].slug);
      setChapterIndex(0);
    }
  }, [yearMeta, bankId, slug]);

  // Sync incoming PrintTarget when launched from Reader or Lists
  useEffect(() => {
    if (!target) return;
    setSource(target.source);
    if (target.listId) setListId(target.listId);
    if (target.yearId) setYearId(target.yearId);
    if (target.bankId) setBankId(target.bankId);
    if (target.slug) setSlug(target.slug);
    if (target.chapterIndex !== undefined) setChapterIndex(target.chapterIndex);
    if (target.minStars !== undefined) setMinStars(target.minStars);
    if (target.title) setSheetTitle(target.title);
    if (target.subtitle) setSheetSubtitle(target.subtitle);
  }, [target]);

  // Load reader slice when printing from archive
  useEffect(() => {
    if (source !== 'reader') return;
    let active = true;
    setLoading(true);
    loadSubjectFromBank(yearId, bankMeta.id, slug)
      .then((subj) => {
        if (!active || !subj) return;
        setChapterNames(subj.chapters.map((c) => c.name));
        const denom = subj.total || subj.theoryCount + subj.mcqCount;
        const out: SheetItem[] = [];
        subj.chapters.forEach((ch, ci) => {
          if (chapterIndex >= 0 && ci !== chapterIndex) return;
          if (
            chapterIndex === -1 &&
            target?.paper &&
            !chapterInPaper(manifest, yearId, slug, ci, target.paper)
          ) {
            return;
          }
          for (const q of ch.theory) {
            if (target?.section && target.section !== 'all' && target.section !== 'MCQ' && q.sec !== target.section) {
              continue;
            }
            if (target?.onlyBookmarked && !store.bookmarks[q.id]) continue;
            if (minStars > 0 && bankMeta.isCombined && starsFor(q.freq, denom) < minStars) continue;
            out.push({
              id: q.id,
              chapter: ch.name,
              section: q.sec,
              broad: q.broad || q.topic || 'General Topics',
              q: q.q,
              marks: q.marks,
              tags: q.tags,
              freq: q.freq,
            });
          }
          if (includeMcqs && (!target?.section || target.section === 'all' || target.section === 'MCQ')) {
            for (const m of ch.mcqs) {
              if (target?.onlyBookmarked && !store.bookmarks[m.id]) continue;
              if (minStars > 0 && bankMeta.isCombined && starsFor(m.freq, denom) < minStars) continue;
              out.push({
                id: m.id,
                chapter: ch.name,
                section: 'MCQ',
                broad: 'Multiple Choice Questions',
                q: m.q,
                tags: m.tags,
                opts: m.opts,
                note: m.note,
                freq: m.freq,
              });
            }
          }
        });
        setReaderItems(out);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [source, yearId, bankMeta, slug, chapterIndex, minStars, includeMcqs, manifest, target, store.bookmarks]);

  const items = useMemo<SheetItem[]>(() => {
    if (source === 'reader') return readerItems;
    const refs: SavedQuestionRef[] =
      source === 'bookmarks'
        ? Object.values(store.bookmarks)
        : (store.lists.find((l) => l.id === listId)?.itemIds ?? [])
            .map((id) => store.bookmarks[id])
            .filter((x): x is SavedQuestionRef => Boolean(x));

    return refs
      .filter((r) => includeMcqs || r.kind !== 'mcq')
      .map((r) => ({
        id: r.id,
        chapter: r.chapter,
        section: r.section || (r.kind === 'mcq' ? 'MCQ' : 'Theory'),
        broad: r.subject,
        q: r.q,
        marks: r.marks,
        tags: r.tags,
        opts: r.opts,
        note: r.note,
        freq: r.freq,
      }));
  }, [source, readerItems, store.bookmarks, store.lists, listId, includeMcqs]);

  const grouped = useMemo(() => {
    const out: { chapter: string; section: string; items: SheetItem[] }[] = [];
    const map = new Map<string, (typeof out)[number]>();
    for (const it of items) {
      const k = `${it.chapter}::${it.section}`;
      let g = map.get(k);
      if (!g) {
        g = { chapter: it.chapter, section: it.section, items: [] };
        map.set(k, g);
        out.push(g);
      }
      g.items.push(it);
    }
    return out;
  }, [items]);

  const densityClass =
    density === 'compact'
      ? 'text-[12px] leading-snug space-y-2'
      : density === 'spacious'
        ? 'text-[14.5px] leading-relaxed space-y-5'
        : 'text-[13.5px] leading-normal space-y-3';

  return (
    <div className="mx-auto max-w-5xl px-5 py-6 sm:px-8">
      {/* Screen-only configurator */}
      <section
        className="no-print mb-8 rounded-xl border p-5 space-y-4"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-rule)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="focus-ring inline-flex cursor-pointer items-center gap-1 text-xs font-medium"
              style={{ color: 'var(--accent)' }}
            >
              <ArrowLeft20Regular className="h-4 w-4" />
              Back
            </button>
            <h1 className="font-display text-xl font-semibold">Printable Revision Sheet</h1>
          </div>

          <button
            type="button"
            disabled={items.length === 0 || loading}
            onClick={() => window.print()}
            className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold disabled:opacity-45"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Print20Regular className="h-4 w-4" />
            Print / Save PDF ({items.length} Qs)
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1">
            <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>Source</span>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as 'bookmarks' | 'list' | 'reader')}
              className="focus-ring w-full rounded-md border px-2.5 py-1.5 text-xs"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
            >
              <option value="reader">Archive Subject / Chapter</option>
              <option value="bookmarks">All Bookmarks ({Object.keys(store.bookmarks).length})</option>
              <option value="list">Custom Revision List</option>
            </select>
          </label>

          {source === 'list' && (
            <label className="block space-y-1">
              <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>List</span>
              <select
                value={listId}
                onChange={(e) => setListId(e.target.value)}
                className="focus-ring w-full rounded-md border px-2.5 py-1.5 text-xs"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              >
                {store.lists.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </label>
          )}

          {source === 'reader' && (
            <>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>Year</span>
                <select
                  value={yearId}
                  onChange={(e) => setYearId(e.target.value as YearId)}
                  className="focus-ring w-full rounded-md border px-2.5 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
                >
                  {manifest.years.map((y) => (
                    <option key={y.id} value={y.id}>{y.short}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>Subject</span>
                <select
                  value={slug}
                  onChange={(e) => { setSlug(e.target.value); setChapterIndex(0); }}
                  className="focus-ring w-full rounded-md border px-2.5 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
                >
                  {bankMeta.subjects.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {manifest.subjectMeta[s.slug]?.display ?? s.subject}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>Chapter</span>
                <select
                  value={chapterIndex}
                  onChange={(e) => setChapterIndex(Number(e.target.value))}
                  className="focus-ring w-full rounded-md border px-2.5 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
                >
                  <option value={-1}>All chapters</option>
                  {chapterNames.map((n, i) => (
                    <option key={n} value={i}>{n}</option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={sheetTitle}
            onChange={(e) => setSheetTitle(e.target.value)}
            placeholder="Sheet heading"
            className="focus-ring rounded-md border px-3 py-1.5 text-xs"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-rule)' }}
          />
          <input
            type="text"
            value={sheetSubtitle}
            onChange={(e) => setSheetSubtitle(e.target.value)}
            placeholder="Subtitle / date line"
            className="focus-ring rounded-md border px-3 py-1.5 text-xs"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-rule)' }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={showMarks} onChange={(e) => setShowMarks(e.target.checked)} className="accent-[var(--accent)]" />
            Marks
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={showTags} onChange={(e) => setShowTags(e.target.checked)} className="accent-[var(--accent)]" />
            Exam tags
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={showCheckboxes} onChange={(e) => setShowCheckboxes(e.target.checked)} className="accent-[var(--accent)]" />
            Revision checkboxes
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={showWritingLines} onChange={(e) => setShowWritingLines(e.target.checked)} className="accent-[var(--accent)]" />
            Answer lines
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={includeMcqs} onChange={(e) => setIncludeMcqs(e.target.checked)} className="accent-[var(--accent)]" />
            Include MCQs
          </label>
          <select
            aria-label="Print density"
            value={density}
            onChange={(e) => setDensity(e.target.value as 'compact' | 'normal' | 'spacious')}
            className="focus-ring ml-auto rounded-md border px-2.5 py-1 text-xs"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-rule)' }}
          >
            <option value="compact">Compact</option>
            <option value="normal">Standard</option>
            <option value="spacious">Spacious</option>
          </select>
        </div>
      </section>

      {/* Broadsheet Paper Preview (Prints Directly!) */}
      <article className="print-only-root rounded-xl border bg-white p-8 text-stone-900 shadow-sm sm:p-12 print:border-0 print:shadow-none">
        <header className="border-b-2 border-stone-900 pb-4">
          <div className="flex items-baseline justify-between gap-4">
            <div className="font-mono-tab text-[11px] uppercase tracking-widest text-stone-500">
              Folio Medica · Revision Broadsheet
            </div>
            <div className="font-mono-tab text-[11px] text-stone-500">
              {items.length} Questions
            </div>
          </div>
          <h2 className="font-display mt-2 text-3xl font-semibold text-stone-900">
            {sheetTitle}
          </h2>
          {sheetSubtitle && (
            <p className="mt-1 text-sm text-stone-600">{sheetSubtitle}</p>
          )}
        </header>

        {loading ? (
          <p className="py-12 text-center text-sm text-stone-500">Preparing revision sheet...</p>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-stone-500">
            No questions match this selection. Choose another chapter or bookmark questions first.
          </p>
        ) : (
          <div className="mt-6 space-y-8">
            {grouped.map((grp) => (
              <section key={`${grp.chapter}-${grp.section}`}>
                <h3 className="font-display border-b border-stone-300 pb-1.5 text-base font-semibold text-stone-900">
                  {grp.chapter}{' '}
                  <span className="font-sans text-xs font-normal text-stone-500">
                    — {grp.section} ({grp.items.length})
                  </span>
                </h3>
                <ol className={`mt-3 ${densityClass}`}>
                  {grp.items.map((it, idx) => (
                    <li key={`${it.id}-${idx}`} className="print-avoid-break">
                      <div className="flex items-start gap-2.5">
                        {showCheckboxes && (
                          <span
                            aria-hidden="true"
                            className="mt-1 inline-block h-3.5 w-3.5 shrink-0 rounded-[2px] border border-stone-400"
                          />
                        )}
                        <span className="font-mono-tab mt-0.5 w-5 shrink-0 text-[11px] text-stone-500">
                          {idx + 1}.
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-stone-900">{it.q}</div>
                          {it.opts && it.opts.length > 0 && (
                            <div className="mt-1.5 grid grid-cols-2 gap-x-6 gap-y-0.5 text-[12px] text-stone-700">
                              {it.opts.map((o, oi) => (
                                <div key={oi}>
                                  <span className="font-mono-tab font-medium">{String.fromCharCode(65 + oi)}.</span> {o}
                                </div>
                              ))}
                            </div>
                          )}
                          {((showMarks && it.marks != null) || (showTags && it.tags.length > 0)) && (
                            <div className="mt-1 font-mono-tab text-[10.5px] text-stone-500">
                              {showMarks && it.marks != null ? `[${it.marks}m]` : ''}{' '}
                              {showTags && it.tags.length > 0 ? it.tags.slice(0, 6).join(' · ') : ''}
                            </div>
                          )}
                          {showWritingLines && (
                            <div className="mt-2.5 space-y-4">
                              <div className="border-b border-dotted border-stone-300" />
                              <div className="border-b border-dotted border-stone-300" />
                            </div>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
