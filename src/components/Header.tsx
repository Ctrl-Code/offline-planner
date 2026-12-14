import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TEST_VERSION } from '../lib/devMode';
import type { Theme } from '../lib/theme';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { formatStamp } from './format';
import { InstallButton } from './InstallButton';

export type View = 'day' | 'month' | 'list';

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
  onArchive: () => void;
  canPrev: boolean;
  canNext: boolean;
  onCleanLogs: () => void;
  canClean: boolean;
  devMode: boolean;
  dataFile: string;
}

function ViewTabs({ view, setView }: { view: View; setView: (v: View) => void }) {
  // The two mockups mark the selected view differently: underline on Day, outlined chip on Month.
  const selected = {
    day: 'border-b-2 border-primary py-1 text-primary',
    list: 'border-b-2 border-primary py-1 text-primary',
    month: 'rounded-sm border border-primary/60 px-2 py-1 text-primary underline underline-offset-4',
  };
  return (
    <nav aria-label="View" className="flex items-center gap-4 touch:gap-1">
      {(['day', 'month', 'list'] as const).map((v) => (
        <button
          key={v}
          type="button"
          aria-current={view === v ? 'page' : undefined}
          onClick={() => setView(v)}
          className={`text-label-lg capitalize transition-colors touch:min-h-11 touch:min-w-11 ${
            view === v ? selected[v] : 'border-b-2 border-transparent py-1 text-on-surface-variant hover:text-on-surface'
          }`}
        >
          {v}
        </button>
      ))}
    </nav>
  );
}

const buildInfo = () =>
  ['Planner ' + __APP_VERSION__, __APP_COMMIT__, 'built ' + formatStamp(Date.parse(__APP_BUILT__))].filter(Boolean).join(' · ');

function SettingsMenu({ onDelete, onArchive, onCleanLogs, canClean, devMode, dataFile }: { onDelete: () => void; onArchive: () => void; onCleanLogs: () => void; canClean: boolean; devMode: boolean; dataFile: string }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const sure = useRef<HTMLDialogElement>(null);
  // Native modal <dialog>: focus moves in, is trapped, Escape closes, focus returns to the opener.
  useEffect(() => {
    if (open && !drawer.current?.open) drawer.current?.showModal();
    if (!open) drawer.current?.close();
  }, [open]);
  useEffect(() => {
    if (confirm && !sure.current?.open) sure.current?.showModal();
    if (!confirm) sure.current?.close();
  }, [confirm]);
  const item =
    'flex min-h-11 w-full items-center gap-3 rounded px-3 py-2 text-left text-label-lg hover:bg-surface-container focus-visible:bg-surface-container';
  return (
    <>
      <button type="button" className="icon-btn" aria-label="Settings" title="Settings" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="menu" />
      </button>
      <Modal dialogRef={drawer} onClose={() => setOpen(false)} labelledBy="settings-title" className="drawer">
        <h2 id="settings-title" className="font-headline text-title-lg">
          Settings
        </h2>
        <ul className="mt-4 flex flex-col gap-1">
          {devMode && (
            <li>
              <button
                type="button"
                className={`${item} text-on-surface`}
                onClick={() => {
                  setOpen(false);
                  onArchive();
                }}
              >
                <Icon name="archive" />
                Archive
              </button>
            </li>
          )}
          <li>
            <button
              type="button"
              className={`${item} text-on-surface`}
              disabled={!canClean}
              onClick={() => {
                setOpen(false);
                setConfirm(true);
              }}
            >
              <Icon name="redo" />
              Clean logs
            </button>
          </li>
          <li>
            <button
              type="button"
              className={`${item} text-error hover:!bg-error-container/40`}
              onClick={() => {
                setOpen(false);
                onDelete();
              }}
            >
              <Icon name="trash" />
              Delete all data
            </button>
          </li>
        </ul>
        <div className="mt-auto select-text break-words pt-6 text-body-sm text-on-surface-variant">
          <p className="mb-1">Data file: {dataFile}</p>
          {devMode && <p className="mb-1">Test version {TEST_VERSION}</p>}
          <p>{buildInfo()}</p>
        </div>
      </Modal>
      <Modal dialogRef={sure} onClose={() => setConfirm(false)} labelledBy="clean-title">
        <h2 id="clean-title" className="font-headline text-title-lg">
          Clean logs
        </h2>
        <p className="mt-2">Keep only the last log entry of every task? Older entries are removed and cannot be restored.</p>
        <div className="mt-4 flex flex-wrap justify-between gap-2">
          <button type="button" className="btn" onClick={() => setConfirm(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn border-error text-error hover:bg-error-container/40"
            onClick={() => {
              setConfirm(false);
              onCleanLogs();
            }}
          >
            Clean logs
          </button>
        </div>
      </Modal>
    </>
  );
}

export function Header(p: Props) {
  const unit = p.view === 'day' ? 'day' : 'month';
  const paged = p.view !== 'list';
  return (
    <header className="border-b border-outline-variant">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4 sm:gap-4 sm:px-6 sm:py-6 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-headline text-[26px] font-semibold leading-8 tracking-tight sm:text-headline-lg" aria-live="polite">
            {p.title}
            {p.devMode && (
              <sup className="ml-1 text-label-md font-normal text-primary print:hidden" title="Developer mode">
                dev<span className="sr-only"> (developer mode)</span>
              </sup>
            )}
          </h1>
          <div className="text-body-sm text-on-surface-variant">{p.status}</div>
        </div>
        <div className="flex flex-col items-start gap-1 sm:gap-2 md:items-end print:hidden">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-4">
            {paged && (
            <div className="flex items-center sm:gap-2">
              <button type="button" className="icon-btn" onClick={p.onPrev} disabled={!p.canPrev} aria-label={`Previous ${unit}`}>
                <Icon name="chevronLeft" />
              </button>
              <button type="button" className="rounded px-2 py-1 text-label-lg hover:bg-surface-container touch:min-h-11" onClick={p.onToday}>
                Today
              </button>
              <button type="button" className="icon-btn" onClick={p.onNext} disabled={!p.canNext} aria-label={`Next ${unit}`}>
                <Icon name="chevronRight" />
              </button>
            </div>
            )}
            {paged && <span className="hidden h-4 w-px bg-outline-variant sm:block" aria-hidden />}
            <div className="flex items-center sm:gap-1">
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
                className="icon-btn !text-primary hover:!bg-secondary-container/50"
                onClick={p.toggleTheme}
                aria-label={p.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title="Toggle theme (T)"
              >
                <Icon name={p.theme === 'dark' ? 'sun' : 'moon'} />
              </button>
              <SettingsMenu onDelete={p.onDelete} onArchive={p.onArchive} onCleanLogs={p.onCleanLogs} canClean={p.canClean} devMode={p.devMode} dataFile={p.dataFile} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-4">
            <InstallButton />
            <div className="flex items-center sm:gap-1">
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
