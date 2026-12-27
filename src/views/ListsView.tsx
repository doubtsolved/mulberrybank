import React, { useMemo, useRef, useState } from 'react';
import {
  Add20Regular,
  ArrowDownload20Regular,
  ArrowSyncCircle16Regular,
  ArrowUpload20Regular,
  Bookmark20Filled,
  Bookmark20Regular,
  CheckmarkCircle16Filled,
  Circle16Regular,
  Delete20Regular,
  Edit20Regular,
  FolderOpen20Regular,
  Print20Regular,
  QuizNew20Regular,
} from '../components/Icons';
import { downloadJson } from '../lib/data';
import { useStudyStore } from '../context/StudyStore';
import type { PrintTarget, SavedQuestionRef } from '../types';

interface ListsViewProps {
  onOpenListPicker: (q: Omit<SavedQuestionRef, 'savedAt'>) => void;
  onOpenPrint: (pt: PrintTarget) => void;
  onQuizList: (listId: string) => void;
}

export function ListsView({ onOpenListPicker, onOpenPrint, onQuizList }: ListsViewProps) {
  const {
    store,
    createList,
    renameList,
    deleteList,
    cycleStatus,
    toggleBookmark,
    toggleItemInList,
    exportBackup,
    importBackup,
    getStatus,
    showToast,
  } = useStudyStore();

  const [selectedId, setSelectedId] = useState<string>('bookmarks');
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [backupFeedback, setBackupFeedback] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeList = useMemo(
    () => (selectedId === 'bookmarks' ? null : store.lists.find((l) => l.id === selectedId) ?? null),
    [selectedId, store.lists]
  );

  const displayedItems = useMemo(() => {
    if (selectedId === 'bookmarks') {
      return Object.values(store.bookmarks).sort((a, b) => b.savedAt - a.savedAt);
    }
    if (!activeList) return [];
    return activeList.itemIds
      .map((id) => store.bookmarks[id])
      .filter((x): x is SavedQuestionRef => Boolean(x));
  }, [selectedId, activeList, store.bookmarks]);

  const activeMcqCount = useMemo(
    () => displayedItems.filter((i) => i.kind === 'mcq').length,
    [displayedItems]
  );

  const activeProgress = useMemo(() => {
    let mastered = 0;
    let revised = 0;
    for (const it of displayedItems) {
      const s = store.progress[it.id];
      if (s === 'mastered') mastered++;
      else if (s === 'revised') revised++;
    }
    return {
      mastered,
      revised,
      pct: displayedItems.length ? Math.round(((mastered + revised) / displayedItems.length) * 100) : 0,
    };
  }, [displayedItems, store.progress]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    const id = createList(newListName, newListDesc);
    setNewListName('');
    setNewListDesc('');
    setShowNewForm(false);
    if (id) setSelectedId(id);
  };

  const handleRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !editName.trim()) return;
    renameList(editingId, editName, editDesc);
    setEditingId(null);
  };

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJson(`folio-medica-backup-${stamp}.json`, exportBackup());
    showToast('Exported JSON backup');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(String(reader.result));
        const res = importBackup(json);
        setBackupFeedback(res.message);
      } catch {
        setBackupFeedback('Could not read file. Please select a valid JSON backup.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-[1380px] px-5 py-8 sm:px-8 sm:py-10 animate-settle">
      <header className="flex flex-col gap-5 border-b pb-6 sm:flex-row sm:items-end sm:justify-between" style={{ borderColor: 'var(--border-rule)' }}>
        <div>
          <p className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
            Synced Locally · Instant cross-tab storage
          </p>
          <h1 className="font-display mt-1.5 text-3xl font-semibold tracking-tight sm:text-4xl">
            Bookmarks &amp; Revision Lists
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-rule)' }}
          >
            <ArrowDownload20Regular className="h-4 w-4" />
            Export Backup
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-rule)' }}
          >
            <ArrowUpload20Regular className="h-4 w-4" />
            Import Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setShowNewForm((v) => !v)}
            className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Add20Regular className="h-4 w-4" />
            New List
          </button>
        </div>
      </header>

      {backupFeedback && (
        <div
          className="mt-4 flex items-center justify-between rounded-lg border px-4 py-2.5 text-xs"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-rule)' }}
        >
          <span>{backupFeedback}</span>
          <button type="button" onClick={() => setBackupFeedback(null)} className="cursor-pointer font-medium" style={{ color: 'var(--accent)' }}>
            Dismiss
          </button>
        </div>
      )}

      {showNewForm && (
        <form
          onSubmit={handleCreate}
          className="mt-5 grid gap-3 rounded-xl border p-5 sm:grid-cols-[1fr_1.4fr_auto]"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
        >
          <input
            type="text"
            autoFocus
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="List title (e.g. Surgery Viva)"
            className="focus-ring rounded-md border px-3 py-2 text-sm"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-rule)' }}
          />
          <input
            type="text"
            value={newListDesc}
            onChange={(e) => setNewListDesc(e.target.value)}
            placeholder="Short note (optional)"
            className="focus-ring rounded-md border px-3 py-2 text-sm"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-rule)' }}
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="focus-ring cursor-pointer rounded-md px-4 py-2 text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="focus-ring cursor-pointer rounded-md px-3 py-2 text-xs"
              style={{ color: 'var(--ink-muted)' }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[290px_minmax(0,1fr)]">
        {/* Left List Selector */}
        <aside className="space-y-2">
          <button
            type="button"
            onClick={() => setSelectedId('bookmarks')}
            className="focus-ring flex w-full cursor-pointer items-center justify-between rounded-lg border px-3.5 py-3 text-left transition-colors"
            style={{
              backgroundColor: selectedId === 'bookmarks' ? 'var(--accent-soft)' : 'var(--bg-elevated)',
              borderColor: selectedId === 'bookmarks' ? 'var(--accent)' : 'var(--border-rule)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Bookmark20Filled className="h-4.5 w-4.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate text-sm font-semibold">All Bookmarks</span>
            </div>
            <span className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
              {Object.keys(store.bookmarks).length}
            </span>
          </button>

          <div className="pt-2">
            <div className="px-1 pb-1.5 text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
              Custom Lists ({store.lists.length})
            </div>
            <div className="space-y-1.5">
              {store.lists.map((list) => {
                const active = selectedId === list.id;
                const validCount = list.itemIds.filter((id) => Boolean(store.bookmarks[id])).length;
                return (
                  <button
                    key={list.id}
                    type="button"
                    onClick={() => setSelectedId(list.id)}
                    className="focus-ring flex w-full cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--bg-surface)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--border-strong)' : 'var(--border-rule)',
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FolderOpen20Regular className="h-4 w-4 shrink-0" style={{ color: active ? 'var(--accent)' : 'var(--ink-muted)' }} />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{list.name}</div>
                      </div>
                    </div>
                    <span className="font-mono-tab text-xs shrink-0" style={{ color: 'var(--ink-muted)' }}>
                      {validCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right List Contents */}
        <section className="min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--border-strong)' }}>
            {editingId && activeList && editingId === activeList.id ? (
              <form onSubmit={handleRename} className="flex flex-wrap items-center gap-2 w-full">
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="focus-ring rounded-md border px-3 py-1.5 text-sm font-semibold"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
                />
                <input
                  type="text"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder="Description"
                  className="focus-ring flex-1 min-w-[180px] rounded-md border px-3 py-1.5 text-sm"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-rule)' }}
                />
                <button type="submit" className="focus-ring cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}>
                  Save
                </button>
                <button type="button" onClick={() => setEditingId(null)} className="focus-ring cursor-pointer text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <div className="min-w-0">
                  <h2 className="font-display text-2xl font-semibold">
                    {activeList ? activeList.name : 'All Bookmarks'}
                  </h2>
                  {activeList?.description && (
                    <p className="mt-0.5 text-sm" style={{ color: 'var(--ink-secondary)' }}>
                      {activeList.description}
                    </p>
                  )}
                  <div className="mt-1.5 font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {displayedItems.length} saved · {activeProgress.revised} revised · {activeProgress.mastered} mastered ({activeProgress.pct}%)
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {activeList && activeMcqCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onQuizList(activeList.id)}
                      className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-rule)' }}
                    >
                      <QuizNew20Regular className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                      Quiz MCQs ({activeMcqCount})
                    </button>
                  )}
                  {displayedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPrint({
                          source: activeList ? 'list' : 'bookmarks',
                          listId: activeList?.id,
                          title: activeList ? activeList.name : 'Bookmarked Revision Sheet',
                          subtitle: activeList?.description || `${displayedItems.length} saved questions`,
                        })
                      }
                      className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-rule)' }}
                    >
                      <Print20Regular className="h-4 w-4" />
                      Print List
                    </button>
                  )}
                  {activeList && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(activeList.id);
                          setEditName(activeList.name);
                          setEditDesc(activeList.description);
                        }}
                        aria-label="Edit list"
                        className="focus-ring cursor-pointer rounded-md border p-1.5"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-rule)' }}
                      >
                        <Edit20Regular className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteList(activeList.id);
                          setSelectedId('bookmarks');
                        }}
                        aria-label="Delete list"
                        className="focus-ring cursor-pointer rounded-md border p-1.5"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-rule)', color: 'var(--flagged)' }}
                      >
                        <Delete20Regular className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          {displayedItems.length === 0 ? (
            <div className="mt-6 rounded-xl border p-12 text-center" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-rule)' }}>
              <Bookmark20Regular className="mx-auto h-7 w-7 opacity-40" />
              <p className="font-display mt-3 text-xl font-medium">Nothing saved here yet</p>
              <p className="mt-1.5 text-sm" style={{ color: 'var(--ink-muted)' }}>
                Click Bookmark or Add to list on any theory question or MCQ while reading to build your focused revision set.
              </p>
            </div>
          ) : (
            <ul className="divide-y" style={{ borderColor: 'var(--border-rule)' }}>
              {displayedItems.map((item, idx) => {
                const st = getStatus(item.id);
                return (
                  <li key={item.id} className="py-4" style={{ borderColor: 'var(--border-rule)' }}>
                    <div className="flex items-start gap-3">
                      <span className="font-mono-tab mt-1 w-6 shrink-0 text-xs" style={{ color: 'var(--ink-muted)' }}>
                        {idx + 1}.
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="reader-prose" style={{ color: 'var(--ink-primary)' }}>{item.q}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                          <span className="font-medium" style={{ color: 'var(--ink-secondary)' }}>{item.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.chapter}</span>
                          {item.section && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{item.section}</span>
                            </>
                          )}
                          {item.marks != null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tab">{item.marks} marks</span>
                            </>
                          )}
                          {item.tags.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tab">{item.tags.slice(0, 4).join(' · ')}</span>
                            </>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => cycleStatus(item.id)}
                            className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-xs font-medium"
                            style={{
                              color:
                                st === 'mastered'
                                  ? 'var(--mastered)'
                                  : st === 'revised'
                                    ? 'var(--revised)'
                                    : 'var(--ink-muted)',
                              backgroundColor:
                                st === 'mastered'
                                  ? 'var(--mastered-soft)'
                                  : st === 'revised'
                                    ? 'var(--revised-soft)'
                                    : 'transparent',
                            }}
                          >
                            {st === 'mastered' ? (
                              <CheckmarkCircle16Filled className="h-3.5 w-3.5" />
                            ) : st === 'revised' ? (
                              <ArrowSyncCircle16Regular className="h-3.5 w-3.5" />
                            ) : (
                              <Circle16Regular className="h-3.5 w-3.5" />
                            )}
                            {st === 'mastered' ? 'Mastered' : st === 'revised' ? 'Revised' : 'Mark revised'}
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenListPicker(item)}
                            className="focus-ring cursor-pointer rounded px-2 py-1 text-xs font-medium"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            Manage lists
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              activeList ? toggleItemInList(activeList.id, item) : toggleBookmark(item)
                            }
                            className="focus-ring cursor-pointer rounded px-2 py-1 text-xs font-medium"
                            style={{ color: 'var(--flagged)' }}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
