import { useEffect, useRef } from 'react';
import { anchorDate, listTasks } from '../lib/list';
import type { Planner, Task } from '../lib/planner';
import { formatDay, formatTime } from './format';

interface Props {
  planner: Planner;
  today: string;
  openTask: (t: Task) => void;
}

const fmt: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };

export function ListView({ planner, today, openTask }: Props) {
  const groups = listTasks(planner, today);
  const anchor = anchorDate(groups, today);
  const anchorRef = useRef<HTMLElement>(null);
  // Block body: scrollIntoView returns a Promise in newer browsers, and React would call it as the cleanup.
  useEffect(() => {
    anchorRef.current?.scrollIntoView({ block: 'start' });
  }, []); // once, on opening

  if (!groups.length) return <p className="py-8 text-center text-body-md text-on-surface-variant">No tasks yet.</p>;
  return (
    <section aria-label="All tasks" className="mx-auto max-w-[39rem] sm:pt-2">
      {groups.map((g) => (
        <section key={g.date} ref={g.date === anchor ? anchorRef : undefined} aria-labelledby={`list-${g.date}`} className="mb-8 scroll-mt-4 print:break-inside-avoid">
          <h2 id={`list-${g.date}`} className="flex items-center gap-2 border-b border-outline-variant pb-2 text-label-md uppercase tracking-wider text-on-surface-variant">
            {formatDay(g.date, fmt)}
            {g.date === today && <span className="rounded-full bg-primary px-2 py-0.5 text-label-md normal-case tracking-normal text-on-primary">Today</span>}
          </h2>
          <ul className="divide-y divide-outline-variant/60">
            {g.tasks.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => openTask(t)}
                  className="flex min-h-11 w-full flex-wrap items-center gap-x-3 gap-y-1 rounded px-1 py-3 text-left transition-colors hover:bg-surface-container focus-visible:bg-surface-container"
                >
                  <span className={`w-16 shrink-0 font-mono text-mono-sm tabular-nums ${g.date < today ? 'text-on-surface-variant' : 'text-primary'}`}>{t.time && formatTime(t.time)}</span>
                  <span className={`min-w-0 flex-1 basis-[calc(100%-4.75rem)] break-words text-body-lg sm:basis-0 ${t.done ? 'text-on-surface-variant line-through' : g.date < today ? 'text-on-surface-variant' : ''}`}>
                    {t.title}
                    {t.done && <span className="sr-only"> (done)</span>}
                  </span>
                  {t.carriedOver && (
                    <span className="ml-[4.75rem] rounded-full bg-secondary-container px-2 py-0.5 text-label-md text-on-secondary-container sm:ml-0">↳ carried over</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
