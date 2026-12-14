import { useState, type FormEvent, type RefObject } from 'react';
import { addTask, newId, tasksForDay, type Planner } from '../lib/planner';
import { todayISO } from '../lib/dates';
import { parseQuickAdd } from '../lib/time';
import { formatTime, type Flash } from './format';
import { TaskItem } from './TaskItem';

interface Props {
  date: string;
  planner: Planner;
  disabled: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  flash: Flash | null;
  update: (fn: (p: Planner) => Planner, session?: string) => void;
  notify: (message: string) => void;
}

export function DayView({ date, planner, disabled, inputRef, flash, update, notify }: Props) {
  const [text, setText] = useState('');
  const parsed = parseQuickAdd(text);
  const { untimed, timed } = tasksForDay(planner, date);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!parsed.title || disabled) return;
    // built once: a replayed edit must keep the same id
    const task = { id: newId(), title: parsed.title, time: parsed.time, date, done: false, carriedOver: false, createdAt: Date.now() };
    const at = new Date().toISOString();
    const today = todayISO();
    update((p) => addTask(p, task, at, today));
    setText('');
  };

  return (
    <section aria-label="Tasks" className="mx-auto max-w-[39rem] sm:pt-2">
      <form onSubmit={submit} className="mb-2 flex items-center gap-2 border-b-2 border-outline-variant py-4 transition-colors touch:py-1.5 focus-within:border-primary">
        <label htmlFor="quick-add" className="sr-only">
          Add a task (optionally with a time, e.g. "Call Sam 2pm")
        </label>
        <input
          id="quick-add"
          ref={inputRef}
          className="min-w-0 flex-1 bg-transparent text-body-lg outline-none touch:min-h-11 placeholder:text-on-surface-variant/80"
          placeholder="Add a task…  (e.g. Call Sam 2pm)"
          autoComplete="off"
          value={text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
        />
        <span aria-live="polite" className="font-mono text-mono-sm tabular-nums text-primary">
          {parsed.time && `at ${formatTime(parsed.time)}`}
        </span>
      </form>

      <ul aria-label="Tasks without a time" className="divide-y divide-outline-variant/60">
        {untimed.map((t) => (
          <TaskItem key={t.id} task={t} flash={flash?.id === t.id ? flash : null} disabled={disabled} update={update} notify={notify} />
        ))}
      </ul>
      {timed.length > 0 && (
        <>
          <h2 className="mt-8 border-b border-outline-variant pb-2 text-label-md uppercase tracking-wider text-on-surface-variant">Schedule</h2>
          <ul aria-label="Timed tasks" className="divide-y divide-outline-variant/60">
            {timed.map((t) => (
              <TaskItem key={t.id} task={t} flash={flash?.id === t.id ? flash : null} disabled={disabled} update={update} notify={notify} />
            ))}
          </ul>
        </>
      )}
      {!untimed.length && !timed.length && <p className="py-8 text-center text-body-md text-on-surface-variant">Nothing planned.</p>}
    </section>
  );
}
