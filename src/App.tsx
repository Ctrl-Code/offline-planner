import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArchiveDialog } from './components/ArchiveDialog';
import { DataDialog } from './components/DataDialog';
import { DayView } from './components/DayView';
import { describeDataFile, formatDay, formatMonth, formatStamp, type Flash } from './components/format';
import { Header, type View } from './components/Header';
import { ListView } from './components/ListView';
import { MonthView } from './components/MonthView';
import { SyncDialog } from './components/SyncDialog';
import { addMonths, clampToWindow, todayISO } from './lib/dates';
import { inWindow } from './lib/list';
import { isEmptyPlanner, serialize, trimLogs } from './lib/planner';
import { History, type Outcome } from './lib/history';
import { clampMonth, clampRoute, formatRoute, readRoute, stepDate, type Route } from './lib/route';
import { downloadJSON, fileApiSupported, fileLinks, localStore } from './lib/storage';
import { SyncEngine } from './lib/sync';
import { useDevMode } from './lib/devMode';
import { currentTheme, setTheme, type Theme } from './lib/theme';

const engine = new SyncEngine({
  local: localStore,
  links: fileLinks,
  today: todayISO,
  now: Date.now,
  confirm: (m) => window.confirm(m),
});
void engine.start();
const undoLog = new History(engine);

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  !(t instanceof HTMLInputElement && t.type === 'checkbox') && // ticking leaves focus there; Ctrl+Z must still work
  (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));

export default function App() {
  const state = useSyncExternalStore(engine.subscribe, engine.getState);
  const [today, setToday] = useState(todayISO);
  const [initial] = useState(() => {
    const r = readRoute(location);
    return r && clampRoute(r, todayISO());
  });
  const [view, setView] = useState<View>(initial?.view ?? 'day');
  const [date, setDate] = useState(initial?.view === 'day' ? initial.date : today);
  const [month, setMonth] = useState(() => (initial?.view === 'month' ? initial.date : addMonths(today, 0)));
  const [theme, setThemeState] = useState<Theme>(currentTheme);
  const [syncOpen, setSyncOpen] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [notice, setNotice] = useState<{ text: string } | null>(null);
  const [devMode, registerTodayTap] = useDevMode((text) => setNotice({ text }));
  const inputRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const canEdit = engine.canEdit;

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    setThemeState(next);
  };
  const cur = view === 'day' ? date : month;
  const canPrev = view !== 'list' && stepDate(view, cur, -1, today) !== cur;
  const canNext = view !== 'list' && stepDate(view, cur, 1, today) !== cur;
  const step = (n: number) => {
    if (view === 'day') setDate((d) => stepDate('day', d, n, today));
    else if (view === 'month') setMonth((m) => stepDate('month', m, n, today));
  };
  const openDay = (d: string) => {
    setDate(clampToWindow(d, today));
    setView('day');
  };
  // Same highlight as undo/redo navigation: DayView's TaskItem scrolls to and flashes it.
  const openTask = (t: { id: string; date: string }) => {
    openDay(t.date);
    setFlash({ id: t.id });
  };

  // Keep the URL in step with the view, and follow it on Back/Forward.
  useEffect(() => {
    const url = formatRoute(view === 'list' ? { view } : { view, date: view === 'day' ? date : month });
    // Replace "/", invalid, out-of-window and old hash URLs so Back does not return to them.
    const raw = readRoute(location);
    if (location.hash || !raw || formatRoute(clampRoute(raw, todayRef.current)) !== formatRoute(raw)) history.replaceState(null, '', url);
    else if (location.pathname !== url) history.pushState(null, '', url);
  }, [view, date, month]);
  useEffect(() => {
    const onPop = () => {
      const raw: Route = readRoute(location) ?? { view: 'day', date: todayISO() };
      const route = clampRoute(raw, todayISO());
      if (formatRoute(route) !== formatRoute(raw)) history.replaceState(null, '', formatRoute(route));
      setView(route.view);
      if (route.view !== 'list') (route.view === 'day' ? setDate : setMonth)(route.date);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Date change while open: follow "today" if it was being viewed, then roll over.
  const todayRef = useRef(today);
  useEffect(() => {
    const check = () => {
      const prev = todayRef.current;
      const now = todayISO();
      if (now !== prev) {
        todayRef.current = now;
        setToday(now);
        setDate((d) => (d === prev ? now : d));
      }
      engine.rollover();
    };
    const onFocus = () => {
      check();
      engine.sync();
    };
    const onVisible = () => document.visibilityState === 'visible' && onFocus();
    const onUnload = (e: BeforeUnloadEvent) => engine.busy && e.preventDefault();
    const timer = setInterval(check, 30_000);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  const show = (outcome: Outcome | null) => {
    if (!outcome) return;
    setNotice({ text: outcome.message });
    const { at } = outcome;
    if (!at || !inWindow(at.date, today)) return; // archived change: notice only, stay inside the window
    setView(at.view);
    if (at.view === 'day') setDate(at.date);
    else setMonth(addMonths(at.date, 0));
    setFlash(at.highlight ? { id: at.highlight } : null);
  };
  const undo = () => show(undoLog.undo());
  const redo = () => show(undoLog.redo());
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 1500);
    return () => clearTimeout(timer);
  }, [flash]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Keyboard shortcuts (ignored while typing or in dialogs).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || isTyping(e.target) || syncOpen || dataOpen || archiveOpen) return;
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        const isRedo = (key === 'z' && e.shiftKey) || (key === 'y' && e.ctrlKey && !e.shiftKey);
        if (!isRedo && key !== 'z') return;
        e.preventDefault();
        (isRedo ? redo : undo)();
        return;
      }
      if (e.shiftKey) return;
      const actions: Record<string, () => void> = {
        arrowleft: () => step(-1),
        arrowright: () => step(1),
        n: () => {
          setView('day');
          setTimeout(() => inputRef.current?.focus());
        },
        m: () => setView((v) => (v === 'day' ? 'month' : 'day')),
        l: () => setView('list'),
        t: toggleTheme,
      };
      const action = actions[key];
      if (action) {
        e.preventDefault();
        action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    const error = undoLog.importText(await file.text());
    if (error) alert(error);
  };

  const { sync } = state;
  const status = (
    <>
      {state.planner.updatedAt ? (
        <span>
          Last changed <span className="font-mono text-mono-sm tabular-nums">{formatStamp(state.planner.updatedAt)}</span>
        </span>
      ) : (
        <span>No changes yet</span>
      )}
      {sync.kind === 'ok' && <span> · Synced to {sync.fileName}</span>}
    </>
  );

  return (
    <div className="min-h-dvh">
      <Header
        title={view === 'day' ? formatDay(date) : view === 'list' ? 'All tasks' : formatMonth(month)}
        view={view}
        setView={setView}
        canPrev={canPrev}
        canNext={canNext}
        onPrev={() => step(-1)}
        onNext={() => step(1)}
        onToday={() => {
          registerTodayTap();
          if (view === 'day') setDate(today);
          else setMonth(addMonths(today, 0)); // hidden in list view
        }}
        devMode={devMode}
        dataFile={describeDataFile(sync)}
        status={status}
        onUndo={canEdit && undoLog.canUndo ? undo : null}
        onRedo={canEdit && undoLog.canRedo ? redo : null}
        theme={theme}
        toggleTheme={toggleTheme}
        onExport={() => downloadJSON(serialize(state.planner), 'planner.json')}
        onImport={() => importRef.current?.click()}
        onLink={fileApiSupported ? () => setSyncOpen(true) : null}
        onDelete={() => setDataOpen(true)}
        onArchive={() => setArchiveOpen(true)}
        canClean={canEdit}
        onCleanLogs={() => {
          undoLog.edit(trimLogs); // log-only change: no undo step (History.diff ignores logs)
          setNotice({ text: 'Logs cleaned.' });
        }}
      />
      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => {
          void importFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {state.info && (
        <div
          role="status"
          className="mx-auto mt-4 flex w-[calc(100%-2rem)] sm:w-[calc(100%-3rem)] max-w-[69rem] flex-wrap items-center gap-2 rounded-md bg-secondary-container/40 px-4 py-3 text-body-md print:hidden"
        >
          <p className="mr-auto">{state.info}</p>
          <button type="button" className="btn" onClick={() => engine.dismissInfo()}>
            Dismiss
          </button>
        </div>
      )}
      {(state.localError || sync.kind === 'error' || sync.kind === 'reconnect') && (
        <div
          role="alert"
          className={`mx-auto mt-4 flex w-[calc(100%-2rem)] sm:w-[calc(100%-3rem)] max-w-[69rem] flex-wrap items-center gap-2 rounded-md px-4 py-3 text-body-md print:hidden ${
            sync.kind === 'reconnect' && !state.localError
              ? 'bg-warning-container text-on-warning-container'
              : 'bg-error-container text-on-error-container'
          }`}
        >
          <p className="mr-auto">
            {sync.kind === 'reconnect' && `Reconnect ${sync.fileName} to continue: its data may be newer than this device's.`}
            {sync.kind === 'error' && sync.message}
            {state.localError && ` ${state.localError}`}
          </p>
          {sync.kind === 'reconnect' && (
            <button type="button" className="btn border-current bg-card" onClick={() => engine.reconnect()}>
              Reconnect
            </button>
          )}
          {sync.kind === 'error' && (
            <button type="button" className="btn border-current bg-card" onClick={() => engine.sync()}>
              Retry
            </button>
          )}
          {sync.kind !== 'none' && sync.kind !== 'ok' && (
            <button type="button" className="btn bg-card" onClick={() => engine.unlink()}>
              Unlink
            </button>
          )}
        </div>
      )}

      <main className="px-4 py-4 sm:px-6 sm:py-6">
        {!state.ready ? (
          <p className="py-8 text-center text-body-md text-on-surface-variant" role="status">
            Loading…
          </p>
        ) : view === 'day' ? (
          <DayView
            date={date}
            planner={state.planner}
            disabled={!canEdit}
            inputRef={inputRef}
            flash={flash}
            update={(fn, session) => undoLog.edit(fn, session)}
            notify={(text) => setNotice({ text })}
          />
        ) : view === 'list' ? (
          <ListView planner={state.planner} today={today} openTask={openTask} />
        ) : (
          <MonthView
            month={month}
            today={today}
            planner={state.planner}
            disabled={!canEdit}
            flash={flash}
            update={(fn, session) => undoLog.edit(fn, session)}
            openDay={openDay}
            goMonth={(m) => setMonth(clampMonth(m, today))}
          />
        )}
      </main>

      <p
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] flex justify-center px-4 print:hidden"
      >
        {notice && <span className="rounded bg-inverse-surface px-4 py-2 text-body-md text-inverse-on-surface shadow-ambient">{notice.text}</span>}
      </p>

      <ArchiveDialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        planner={state.planner}
        today={today}
        disabled={!canEdit}
        devMode={devMode}
        update={(fn) => undoLog.edit(fn)}
      />
      <DataDialog
        open={dataOpen}
        onClose={() => setDataOpen(false)}
        store={localStore}
        deleteAll={() => undoLog.deleteAll()}
        canDelete={canEdit && !isEmptyPlanner(state.planner)}
        fileName={sync.kind === 'none' ? null : sync.fileName}
      />
      {fileApiSupported && <SyncDialog onLinked={() => undoLog.clear()} open={syncOpen} onClose={() => setSyncOpen(false)} engine={engine} status={sync} />}
    </div>
  );
}
