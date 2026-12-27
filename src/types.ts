export type YearId = 'final' | 'part1' | 'year2' | 'year1';

export type MasteryStatus = 'unread' | 'revised' | 'mastered';

export type ConfidenceLevel = 'sure' | 'unsure' | 'guess';

export type RouteView =
  | 'home'
  | 'reader'
  | 'quiz'
  | 'analytics'
  | 'lists'
  | 'print';

export interface SubjectMeta {
  name: string;
  slug: string;
  display: string;
  tags: string[];
}

export interface SubjectSummary {
  subject: string;
  slug: string;
  theoryCount: number;
  mcqCount: number;
  chapterCount: number;
  total?: number;
}

export interface BankMeta {
  id: string;
  label: string;
  desc: string;
  subtitle: string;
  note?: string;
  isPyq: boolean;
  isCombined: boolean;
  live?: boolean;
  theory: number;
  mcqs: number;
  subjects: SubjectSummary[];
}

export interface YearMeta {
  id: YearId;
  label: string;
  short: string;
  prof: string;
  subjectsLine: string;
  combined: {
    theory: number;
    mcqs: number;
    subjects: SubjectSummary[];
  };
  banks: BankMeta[];
}

export interface Manifest {
  totals: {
    theory: number;
    mcqs: number;
    all: number;
  };
  sectionsStandard: string[];
  sections2026: string[];
  subjectMeta: Record<string, SubjectMeta>;
  paperMap: Record<string, Record<string, number[]>>;
  years: YearMeta[];
}

export interface TheoryQuestion {
  id: string;
  uid: string;
  q: string;
  sec: string;
  origSec?: string;
  topic: string;
  broad: string;
  marks: number | null;
  tags: string[];
  allied: string | null;
  freq?: number;
  diff?: string;
}

export interface McqQuestion {
  id: string;
  uid: string;
  q: string;
  opts: string[];
  tags: string[];
  allied: string | null;
  note: string | null;
  freq?: number;
  diff?: string;
}

export interface ChapterData {
  name: string;
  theory: TheoryQuestion[];
  mcqs: McqQuestion[];
}

export interface SubjectData {
  subject: string;
  slug: string;
  theoryCount: number;
  mcqCount: number;
  total?: number;
  chapters: ChapterData[];
}

export interface BankPayload {
  bankId: string;
  yearId: YearId;
  subjects: SubjectData[];
}

export interface AnalyticsTopic {
  title: string;
  freq: number;
  tags: string[];
  sections: string[];
}

export interface AnalyticsChapter {
  name: string;
  total: number;
  maxFreq: number;
  sections: number[]; // [Long, Short Answer, Short Notes, Explain Why, MCQ]
  topTopics: AnalyticsTopic[];
}

export interface AnalyticsSubject {
  subject: string;
  slug: string;
  total: number;
  chapters: AnalyticsChapter[];
}

export type AnalyticsData = Record<YearId, Record<string, AnalyticsSubject>>;

export interface SavedQuestionRef {
  id: string;
  kind: 'theory' | 'mcq';
  yearId: YearId;
  bankId: string;
  slug: string;
  subject: string;
  chapter: string;
  section?: string;
  q: string;
  marks?: number | null;
  tags: string[];
  opts?: string[];
  note?: string | null;
  freq?: number;
  savedAt: number;
}

export interface RevisionList {
  id: string;
  name: string;
  description: string;
  itemIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface QuizAttempt {
  id: string;
  createdAt: number;
  scopeLabel: string;
  total: number;
  answered: number;
  keyedCount: number;
  correctCount: number;
  flaggedCount: number;
  sureCount: number;
  durationSec: number;
}

export interface LastOpened {
  yearId: YearId;
  bankId: string;
  slug: string;
  chapterIndex: number;
  section: string;
  scrollY?: number;
  timestamp: number;
}

export interface ReaderPrefs {
  theme: 'light' | 'dark';
  fontScale: number; // 0.9 to 1.25
}

export interface StudyStoreData {
  version: 1;
  progress: Record<string, MasteryStatus>;
  bookmarks: Record<string, SavedQuestionRef>;
  lists: RevisionList[];
  mcqKeys: Record<string, number>; // questionId -> optionIndex (0..3)
  quizHistory: QuizAttempt[];
  lastOpened: LastOpened | null;
  prefs: ReaderPrefs;
}

export interface ReaderTarget {
  yearId: YearId;
  bankId: string;
  slug: string;
  chapterIndex?: number;
  section?: string;
  search?: string;
  minStars?: number;
  paper?: 'all' | '1' | '2';
}

export interface PrintTarget {
  source: 'reader' | 'list' | 'bookmarks';
  title?: string;
  subtitle?: string;
  listId?: string;
  yearId?: YearId;
  bankId?: string;
  slug?: string;
  chapterIndex?: number; // -1 for all chapters
  section?: string;
  paper?: 'all' | '1' | '2';
  minStars?: number;
  onlyBookmarked?: boolean;
}
