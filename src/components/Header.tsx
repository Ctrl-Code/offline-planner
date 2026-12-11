import type { ReactNode } from 'react';
import type { Theme } from '../lib/theme';
import { Icon } from './Icon';
import { InstallButton } from './InstallButton';

export type View = 'day' | 'month';

interface Props {
  title: string;
  view: View;
  setView: (v: View) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  status: ReactNode;
  onUndo: (() => void) | null;
  onRedo: (() => void) | null;
  theme: Theme;
  toggleTheme: () => void;
  onExport: () => void;
  onImport: () => void;
  onLink: (() => void) | null;
  onDelete: () => void;
}

function ViewTabs({ view, setView }: { view: View; setView: (v: View) => void }) {
  // The two mockups mark the selected view differently: underline on Day, outlined chip on Month.
  const selected = {
    day: 'border-b-2 border-primary py-1 text-primary',
    month: 'rounded-sm border border-primary/60 px-2 py-1 text-primary underline underline-offset-4',
  };
  return (
    <nav aria-label="View" className="flex items-center gap-4">
      {(['day', 'month'] as const).map((v) => (
        <button
          key={v}
          type="button"
          aria-current={view === v ? 'page' : undefined}
          onClick={() => setView(v)}
          className={`min-h-9 text-label-lg capitalize transition-colors sm:min-h-0 ${
            view === v ? selected[v] : 'border-b-2 border-transparent py-1 text-on-surface-variant hover:text-on-surface'
          }`}
        >
          {v}
        </button>
      ))}
    </nav>
  );
}

export function Header(p: Props) {
  const unit = p.view === 'day' ? 'day' : 'month';
  return (
    <header className="border-b border-outline-variant">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-6 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-headline text-headline-lg" aria-live="polite">
            {p.title}
          </h1>
          <div className="text-body-sm text-on-surface-variant">{p.status}</div>
        </div>
        <div className="flex flex-col items-start gap-2 md:items-end print:hidden">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-4">
            <div className="flex items-center gap-1 sm:gap-2">
              <button type="button" className="icon-btn" onClick={p.onPrev} aria-label={`Previous ${unit}`}>
                <Icon name="chevronLeft" />
              </button>
              <button type="button" className="min-h-9 rounded px-2 py-1 text-label-lg hover:bg-surface-container sm:min-h-0" onClick={p.onToday}>
                Today
              </button>
              <button type="button" className="icon-btn" onClick={p.onNext} aria-label={`Next ${unit}`}>
                <Icon name="chevronRight" />
              </button>
            </div>
            <span className="hidden h-4 w-px bg-outline-variant sm:block" aria-hidden />
            <div className="flex items-center gap-1">
              <button type="button" className="icon-btn" onClick={p.onExport} aria-label="Export JSON" title="Export JSON">
                <Icon name="download" />
              </button>
              <button type="button" className="icon-btn" onClick={p.onImport} aria-label="Import JSON" title="Import JSON">
                <Icon name="upload" />
              </button>
              {p.onLink && (
                <button type="button" className="icon-btn" onClick={p.onLink} aria-label="Link sync file" title="Link sync file">
                  <Icon name="link" />
                </button>
              )}
              <button
                type="button"
                className="icon-btn hover:!bg-error-container/40 hover:!text-error"
                onClick={p.onDelete}
                aria-label="Delete data"
                title="Delete data"
              >
                <Icon name="trash" />
              </button>
              <button
                type="button"
                className="icon-btn !text-primary hover:!bg-secondary-container/50"
                onClick={p.toggleTheme}
                aria-label={p.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title="Toggle theme (T)"
              >
                <Icon name={p.theme === 'dark' ? 'sun' : 'moon'} />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <InstallButton />
            <div className="flex items-center gap-1">
              <button type="button" className="icon-btn" onClick={p.onUndo ?? undefined} disabled={!p.onUndo} aria-label="Undo" title="Undo (Ctrl/⌘+Z)">
                <Icon name="undo" />
              </button>
              <button type="button" className="icon-btn" onClick={p.onRedo ?? undefined} disabled={!p.onRedo} aria-label="Redo" title="Redo (Ctrl/⌘+Shift+Z)">
                <Icon name="redo" />
              </button>
            </div>
            <ViewTabs view={p.view} setView={p.setView} />
          </div>
        </div>
      </div>
    </header>
  );
}
