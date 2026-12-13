import { useEffect, useRef } from 'react';
import { addSamples, archivedTasks, sampleTasks } from '../lib/archive';
import { deleteTask, type Planner } from '../lib/planner';
import { formatDay, formatTime } from './format';

interface Props {
  open: boolean;
  onClose: () => void;
  planner: Planner;
  today: string;
  disabled: boolean;
  devMode: boolean;
  update: (fn: (p: Planner) => Planner) => void;
}

const fmt: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };

export function ArchiveDialog({ open, onClose, planner, today, disabled, devMode, update }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    if (!open) ref.current?.close();
  }, [open]);
  const groups = archivedTasks(planner, today);
  const addSamplesNow = () => {
    const samples = sampleTasks(today); // built once: a replayed edit keeps the same ids
    const at = new Date().toISOString();
    update((p) => addSamples(p, samples, at));
  };
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="archive-title" className="dialog max-h-[85dvh] overflow-y-auto" onKeyDown={(e) => e.stopPropagation()}>
      <h2 id="archive-title" className="font-headline text-title-lg">
        Archive
      </h2>
      <p className="mt-1 text-body-sm text-on-surface-variant">Tasks dated outside the planner window.</p>
      {groups.length ? (
        groups.map((g) => (
          <section key={g.date} aria-label={formatDay(g.date, fmt)} className="mt-4">
            <h3 className="border-b border-outline-variant pb-1 text-label-md uppercase tracking-wider text-on-surface-variant">{formatDay(g.date, fmt)}</h3>
            <ul className="divide-y divide-outline-variant/60">
              {g.tasks.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2">
                  <span className="w-16 shrink-0 font-mono text-mono-sm tabular-nums text-primary">{t.time && formatTime(t.time)}</span>
                  <span className={`min-w-0 flex-1 break-words ${t.done ? 'text-on-surface-variant line-through' : ''}`}>
                    {t.title}
                    {t.done && <span className="sr-only"> (done)</span>}
                  </span>
                  <button
                    type="button"
                    className="btn border-error text-error hover:bg-error-container/40"
                    disabled={disabled}
                    aria-label={`Delete ${t.title}`}
                    onClick={() => update((p) => deleteTask(p, t.id))}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <p className="py-6 text-center text-on-surface-variant">No archived tasks.</p>
      )}
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        {devMode ? (
          <button type="button" className="btn" disabled={disabled} onClick={addSamplesNow}>
            Add sample tasks
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}
