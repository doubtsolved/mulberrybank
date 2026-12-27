import React from 'react';
import { Print20Regular } from './Icons';
import type { RouteView } from '../types';

interface TopBarProps {
  activeView: RouteView;
  onNavigate: (view: RouteView) => void;
  onOpenPrint: () => void;
}

const NAV_ITEMS: { id: RouteView; label: string }[] = [
  { id: 'home', label: 'Browse' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'lists', label: 'Lists' },
];

export function TopBar({ activeView, onNavigate, onOpenPrint }: TopBarProps) {
  return (
    <header
      className="no-print sticky top-0 z-30 border-b backdrop-blur-md transition-colors duration-200"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
        borderColor: 'var(--border-rule)',
      }}
    >
      <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-4 px-5 sm:gap-8 sm:px-8">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display focus-ring cursor-pointer whitespace-nowrap shrink-0 text-xl font-semibold tracking-tight transition-opacity hover:opacity-80"
          style={{ color: 'var(--ink-primary)' }}
        >
          Folio Medica
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          aria-label="Primary"
          className="flex items-center gap-4 overflow-x-auto sm:gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeView === item.id ||
              (item.id === 'home' && activeView === 'reader');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="focus-ring relative cursor-pointer whitespace-nowrap shrink-0 py-1.5 text-sm font-medium transition-colors"
                style={{
                  color: isActive ? 'var(--ink-primary)' : 'var(--ink-muted)',
                }}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-0.5 h-[1.5px] transition-opacity duration-150"
                  style={{
                    backgroundColor: 'var(--accent)',
                    opacity: isActive ? 1 : 0,
                  }}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          onClick={onOpenPrint}
          className="focus-ring inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors sm:px-4"
          style={{
            backgroundColor:
              activeView === 'print' ? 'var(--accent-hover)' : 'var(--accent)',
            color: 'var(--accent-ink)',
          }}
        >
          <Print20Regular className="h-4 w-4" />
          <span className="hidden sm:inline">Print Sheet</span>
        </button>
      </div>
    </header>
  );
}
