import React, { useEffect, useState } from 'react';
import { TopBar } from './components/TopBar';
import { Toast } from './components/Toast';
import { ListPickerModal } from './components/ListPickerModal';
import { HomeView } from './views/HomeView';
import { ReaderView } from './views/ReaderView';
import { QuizView, type QuizPreset } from './views/QuizView';
import { AnalyticsView } from './views/AnalyticsView';
import { ListsView } from './views/ListsView';
import { PrintView } from './views/PrintView';
import { StudyStoreProvider } from './context/StudyStore';
import { loadManifest } from './lib/data';
import type {
  Manifest,
  PrintTarget,
  ReaderTarget,
  RouteView,
  SavedQuestionRef,
  YearId,
} from './types';

function AppShell() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<RouteView>('home');
  const [previousView, setPreviousView] = useState<RouteView>('home');
  const [readerTarget, setReaderTarget] = useState<ReaderTarget>({
    yearId: 'final',
    bankId: 'combined',
    slug: 'medicine',
    chapterIndex: 0,
    section: 'all',
  });
  const [quizPreset, setQuizPreset] = useState<QuizPreset | null>(null);
  const [printTarget, setPrintTarget] = useState<PrintTarget | null>(null);
  const [pickerQuestion, setPickerQuestion] = useState<Omit<SavedQuestionRef, 'savedAt'> | null>(null);

  useEffect(() => {
    let active = true;
    loadManifest()
      .then((m) => {
        if (active) setManifest(m);
      })
      .catch((e) => {
        if (active) setLoadError(e instanceof Error ? e.message : 'Unable to load archive.');
      });
    return () => {
      active = false;
    };
  }, []);

  const navigate = (view: RouteView) => {
    if (view !== activeView) {
      setPreviousView(activeView);
      setActiveView(view);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const openReader = (target: ReaderTarget) => {
    setReaderTarget(target);
    navigate('reader');
  };

  const openPrint = (pt?: PrintTarget) => {
    if (pt) {
      setPrintTarget(pt);
    } else if (activeView === 'reader') {
      setPrintTarget({
        source: 'reader',
        yearId: readerTarget.yearId,
        bankId: readerTarget.bankId,
        slug: readerTarget.slug,
        chapterIndex: readerTarget.chapterIndex ?? 0,
        title: manifest?.subjectMeta[readerTarget.slug]?.display ?? 'Revision Sheet',
      });
    } else {
      setPrintTarget(null);
    }
    navigate('print');
  };

  const startQuizFromReader = (yearId: YearId, bankId: string, slug: string, chapterIndex: number) => {
    setQuizPreset({ yearId, bankId, slug, chapterIndex });
    navigate('quiz');
  };

  const startQuizFromList = (listId: string) => {
    setQuizPreset({ yearId: 'final', bankId: 'combined', slug: 'medicine', chapterIndex: -1, listId });
    navigate('quiz');
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}>
      <TopBar activeView={activeView} onNavigate={navigate} onOpenPrint={() => openPrint()} />

      <main className="flex-1">
        {loadError ? (
          <div className="mx-auto max-w-md px-6 py-24 text-center">
            <h1 className="font-display text-2xl font-semibold">Archive Unavailable</h1>
            <p className="mt-2 text-sm" style={{ color: 'var(--ink-muted)' }}>{loadError}</p>
          </div>
        ) : !manifest ? (
          <div className="mx-auto max-w-[1380px] px-5 py-12 sm:px-8 space-y-6">
            <div className="h-12 w-72 rounded-lg animate-pulse" style={{ backgroundColor: 'var(--bg-surface)' }} />
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="h-64 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--bg-surface)' }} />
              <div className="h-64 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--bg-surface)' }} />
            </div>
          </div>
        ) : (
          <>
            {activeView === 'home' && (
              <HomeView
                manifest={manifest}
                onOpenReader={openReader}
                onNavigate={navigate}
              />
            )}
            {activeView === 'reader' && (
              <ReaderView
                manifest={manifest}
                target={readerTarget}
                onChangeTarget={(next) => setReaderTarget(next)}
                onBackHome={() => navigate('home')}
                onOpenListPicker={setPickerQuestion}
                onOpenPrint={openPrint}
                onStartQuiz={startQuizFromReader}
              />
            )}
            {activeView === 'quiz' && (
              <QuizView
                manifest={manifest}
                preset={quizPreset}
                onClearPreset={() => setQuizPreset(null)}
                onOpenListPicker={setPickerQuestion}
              />
            )}
            {activeView === 'analytics' && (
              <AnalyticsView manifest={manifest} onOpenReader={openReader} />
            )}
            {activeView === 'lists' && (
              <ListsView
                onOpenListPicker={setPickerQuestion}
                onOpenPrint={openPrint}
                onQuizList={startQuizFromList}
              />
            )}
            {activeView === 'print' && (
              <PrintView
                manifest={manifest}
                target={printTarget}
                onBack={() => navigate(previousView === 'print' ? 'home' : previousView)}
              />
            )}
          </>
        )}
      </main>

      <footer
        className="no-print mt-12 border-t py-6 text-center text-xs"
        style={{ borderColor: 'var(--border-rule)', color: 'var(--ink-muted)' }}
      >
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-2 px-5 sm:px-8">
          <span className="font-display text-sm font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Folio Medica
          </span>
          <span className="font-mono-tab">
            {manifest
              ? `${manifest.totals.theory.toLocaleString()} theory · ${manifest.totals.mcqs.toLocaleString()} MCQs · Saved locally on this device`
              : 'Loading archive...'}
          </span>
        </div>
      </footer>

      <ListPickerModal question={pickerQuestion} onClose={() => setPickerQuestion(null)} />
      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <StudyStoreProvider>
      <AppShell />
    </StudyStoreProvider>
  );
}
