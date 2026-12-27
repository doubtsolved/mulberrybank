import type {
  AnalyticsData,
  BankPayload,
  Manifest,
  SubjectData,
  YearId,
} from '../types';

let manifestPromise: Promise<Manifest> | null = null;
let analyticsPromise: Promise<AnalyticsData> | null = null;
const bankCache = new Map<string, Promise<BankPayload>>();

export function loadManifest(): Promise<Manifest> {
  if (!manifestPromise) {
    manifestPromise = fetch('/data/manifest.json').then((r) => {
      if (!r.ok) throw new Error('Unable to load archive manifest.');
      return r.json() as Promise<Manifest>;
    });
  }
  return manifestPromise;
}

export function loadAnalytics(): Promise<AnalyticsData> {
  if (!analyticsPromise) {
    analyticsPromise = fetch('/data/analytics.json').then((r) => {
      if (!r.ok) throw new Error('Unable to load analytics data.');
      return r.json() as Promise<AnalyticsData>;
    });
  }
  return analyticsPromise;
}

export function loadBank(yearId: YearId, bankId: string): Promise<BankPayload> {
  const key = bankId === 'combined' ? `combined:${yearId}` : `bank:${bankId}`;
  const existing = bankCache.get(key);
  if (existing) return existing;

  const url =
    bankId === 'combined'
      ? `/data/combined/${yearId}.json`
      : `/data/banks/${bankId}.json`;

  const p = fetch(url).then((r) => {
    if (!r.ok) throw new Error(`Unable to load question bank (${bankId}).`);
    return r.json() as Promise<BankPayload>;
  });
  bankCache.set(key, p);
  return p;
}

export async function loadSubjectFromBank(
  yearId: YearId,
  bankId: string,
  slug: string
): Promise<SubjectData | null> {
  const bank = await loadBank(yearId, bankId);
  return bank.subjects.find((s) => s.slug === slug) ?? null;
}

export function starsFor(freq: number | undefined, subjectTotal: number | undefined): number {
  if (!freq || !subjectTotal) return 0;
  const pct = (freq / subjectTotal) * 100;
  if (pct >= 0.3) return 3;
  if (pct >= 0.15) return 2;
  if (pct >= 0.08) return 1;
  return 0;
}

export function usesNewSections(yearId: YearId, bankId: string): boolean {
  return (
    (yearId === 'year1' || yearId === 'year2') &&
    (bankId === 'combined' || bankId === 'y1sem2026' || bankId === 'y2sem2026')
  );
}

export function chapterInPaper(
  manifest: Manifest | null,
  yearId: YearId,
  slug: string,
  chapterIndex: number,
  paper: 'all' | '1' | '2'
): boolean {
  if (!manifest || paper === 'all') return true;
  const map = manifest.paperMap[yearId]?.[slug];
  if (!map || chapterIndex >= map.length) return true;
  return map[chapterIndex] === Number(paper);
}

export function hasPapersForSubject(
  manifest: Manifest | null,
  yearId: YearId,
  slug: string
): boolean {
  if (!manifest) return false;
  return Boolean(manifest.paperMap[yearId]?.[slug]);
}

export function getTagYear(tag: string): string | null {
  const m = tag.match(/'(\d{2})$/);
  return m ? `20${m[1]}` : null;
}

export function extractUniqueTags(tagsList: string[][]): string[] {
  const counts = new Map<string, number>();
  for (const arr of tagsList) {
    for (const t of arr) {
      counts.set(t, (counts.get(t) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => {
      const ya = getTagYear(a[0]) || '0000';
      const yb = getTagYear(b[0]) || '0000';
      if (ya !== yb) return yb.localeCompare(ya);
      return b[1] - a[1];
    })
    .map(([t]) => t);
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function getSectionDisplayLabel(sec: string): string {
  switch (sec) {
    case 'Long Questions':
      return 'Long Questions';
    case 'Long Essay Questions':
      return 'Long Essay';
    case 'Short Notes / SAQ':
      return 'Short Notes / SAQ';
    case 'Short Answer':
      return 'Short Answer';
    case 'Short Notes':
      return 'Short Notes';
    case 'Explain Why':
      return 'Explain Why';
    case 'Reasoning':
      return 'Reasoning';
    case 'MCQ':
      return 'MCQ';
    default:
      return sec;
  }
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
