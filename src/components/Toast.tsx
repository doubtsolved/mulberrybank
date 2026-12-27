import React from 'react';
import { ArrowCounterclockwise20Regular, Dismiss20Regular } from './Icons';
import { useStudyStore } from '../context/StudyStore';

export function Toast() {
  const { toast, dismissToast } = useStudyStore();
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-5 left-1/2 z-50 -translate-x-1/2 animate-settle"
    >
      <div
        className="flex items-center gap-3 rounded-lg border px-4 py-2.5 shadow-lg"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
          color: 'var(--ink-primary)',
        }}
      >
        <span className="text-sm font-medium whitespace-nowrap">{toast.message}</span>
        {toast.undo && (
          <button
            type="button"
            onClick={() => {
              toast.undo?.();
              dismissToast();
            }}
            className="focus-ring inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <ArrowCounterclockwise20Regular className="h-3.5 w-3.5" />
            Undo
          </button>
        )}
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Dismiss notification"
          className="focus-ring cursor-pointer rounded p-1 transition-colors hover:opacity-70"
          style={{ color: 'var(--ink-muted)' }}
        >
          <Dismiss20Regular className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
