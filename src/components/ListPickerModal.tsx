import React, { useState } from 'react';
import {
  Add20Regular,
  Checkmark20Regular,
  Dismiss20Regular,
  FolderOpen20Regular,
} from './Icons';
import { useStudyStore } from '../context/StudyStore';
import type { SavedQuestionRef } from '../types';

interface ListPickerModalProps {
  question: Omit<SavedQuestionRef, 'savedAt'> | null;
  onClose: () => void;
}

export function ListPickerModal({ question, onClose }: ListPickerModalProps) {
  const { store, toggleItemInList, createList } = useStudyStore();
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  if (!question) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const id = createList(trimmed);
    if (id) {
      toggleItemInList(id, question);
      setNewName('');
      setCreating(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="list-picker-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border p-6 shadow-xl animate-settle"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
          color: 'var(--ink-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="list-picker-title" className="font-display text-xl font-semibold">
              Add to revision list
            </h2>
            <p className="mt-1 line-clamp-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
              {question.q}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="focus-ring cursor-pointer rounded p-1.5 transition-colors hover:opacity-70"
            style={{ color: 'var(--ink-muted)' }}
          >
            <Dismiss20Regular className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 max-h-64 divide-y overflow-y-auto border-y" style={{ borderColor: 'var(--border-rule)' }}>
          {store.lists.length === 0 ? (
            <div className="py-6 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
              No custom lists yet. Create one below.
            </div>
          ) : (
            store.lists.map((list) => {
              const selected = list.itemIds.includes(question.id);
              return (
                <button
                  key={list.id}
                  type="button"
                  onClick={() => toggleItemInList(list.id, question)}
                  className="focus-ring flex w-full cursor-pointer items-center justify-between gap-3 py-3 text-left transition-colors"
                  style={{ borderColor: 'var(--border-rule)' }}
                >
                  <div className="min-w-0 flex-1 flex items-center gap-3">
                    <FolderOpen20Regular
                      className="h-4.5 w-4.5 shrink-0"
                      style={{ color: selected ? 'var(--accent)' : 'var(--ink-muted)' }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{list.name}</div>
                      <div className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
                        {list.itemIds.length} saved
                      </div>
                    </div>
                  </div>
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded border transition-colors"
                    style={{
                      backgroundColor: selected ? 'var(--accent)' : 'transparent',
                      borderColor: selected ? 'var(--accent)' : 'var(--border-strong)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    {selected && <Checkmark20Regular className="h-4 w-4" />}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {creating ? (
          <form onSubmit={handleCreate} className="mt-4 flex items-center gap-2">
            <input
              type="text"
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. CVS Viva Night Before"
              className="focus-ring min-w-0 flex-1 rounded-md border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-strong)',
                color: 'var(--ink-primary)',
              }}
            />
            <button
              type="submit"
              className="focus-ring cursor-pointer whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              Create &amp; Add
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="focus-ring mt-4 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium transition-opacity hover:opacity-80"
            style={{ color: 'var(--accent)' }}
          >
            <Add20Regular className="h-4 w-4" />
            New revision list
          </button>
        )}
      </div>
    </div>
  );
}
