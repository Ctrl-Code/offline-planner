import { useEffect, useRef, useState } from 'react';
import { addMonths, clampToWindow, monthGrid, plannerWindow } from '../lib/dates';
import { countTasks, nearestActiveMonth, newId, setNote, type Planner } from '../lib/planner';
import { Icon } from './Icon';
import { formatDay, type Flash } from './format';

interface Props {
  month: string;
  today: string;
  planner: Planner;
  disabled: boolean;
  flash: Flash | null;
  update: (fn: (p: Planner) => Planner, session?: string) => void;
  openDay: (date: string) => void;
  goMonth: (date: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function MonthView({ month, today, planner, disabled, flash, update, openDay, goMonth }: Props) {
  // `focus` is off when undo/redo selects the date: focusing would swallow the next Ctrl+Z.
  const [selection, setSelection] = useState<{ date: string; focus: boolean } | null>(null);
  const selected = selection?.date ?? null;
  const noteSession = useRef(newId()); // renewed on blur: one undo step per editing session
  const editor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!flash) return;
    setSelection({ date: flash.id, focus: false });
    // after the editor has rendered
    const frame = requestAnimationFrame(() => editor.current?.scrollIntoView({ block: 'center' }));
    return () => cancelAnimationFrame(frame);
  }, [flash]);
  const weeks = monthGrid(month);
  const ym = month.slice(0, 7);
  const [year, mon] = ym.split('-').map(Number);
  const win = plannerWindow(today);
  const go = (y: number, m: number) => goMonth(clampToWindow(`${y}-${String(m).padStart(2, '0')}-01`, today));
  const inWindow = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}` >= win.first.slice(0, 7) && `${y}-${String(m).padStart(2, '0')}` <= win.last.slice(0, 7);
  const years = Array.from({ length: Number(win.last.slice(0, 4)) - Number(win.first.slice(0, 4)) + 1 }, (_, i) => Number(win.first.slice(0, 4)) + i);
  const jump = (dir: -1 | 1) => {
    const hit = nearestActiveMonth(planner, month, dir, win);
    if (!hit) return null;
    const d = `${hit.month}-01`;
    const name = `${formatDay(d, { month: 'short' })} ${hit.month.slice(0, 4)}`;
    const full = formatDay(d, { month: 'long', year: 'numeric' });
    const parts = [hit.tasks && `${hit.tasks} ${hit.tasks === 1 ? 'task' : 'tasks'}`, hit.notes && `${hit.notes} ${hit.notes === 1 ? 'note' : 'notes'}`].filter(Boolean) as string[];
    return (
      <button
        type="button"
        onClick={() => goMonth(d)}
        aria-label={`${dir < 0 ? 'Previous' : 'Next'} month with tasks or notes: ${full}, ${parts.join(', ')}`}
        className="flex min-h-9 items-center gap-1 rounded px-2 text-label-md text-primary hover:bg-card-head"
      >
        {dir < 0 && <Icon name="chevronLeft" />}
        <span className="tabular-nums">{[name, ...parts].join(' · ')}</span>
        {dir > 0 && <Icon name="chevronRight" />}
      </button>
    );
  };
  const prev = jump(-1);
  const next = jump(1);
  const note = selected ? (planner.notes[selected] ?? '') : '';

  return (
    <section aria-label="Month" className="mx-auto max-w-[69rem]">
      <div className="overflow-hidden rounded-sm border border-outline-variant bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant bg-card-head px-2 py-2 print:hidden">
        <select aria-label="Month" className="select" value={mon} onChange={(e) => go(year, Number(e.target.value))}>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i + 1} disabled={!inWindow(year, i + 1)}>{formatDay(addMonths(`${year}-01-01`, i), { month: 'long' })}</option>
          ))}
        </select>
        <select aria-label="Year" className="select" value={year} onChange={(e) => go(Number(e.target.value), mon)}>
          {years.map((y) => <option key={y}>{y}</option>)}
        </select>
        {(prev || next) && (
          <div className="ml-auto flex items-center">
            {prev}
            {prev && next && <span role="separator" aria-orientation="vertical" className="mx-1 h-5 w-px bg-outline-variant" />}
            {next}
          </div>
        )}
      </div>
      <table className="w-full table-fixed border-separate border-spacing-0">
        <thead>
          <tr>
            {WEEKDAYS.map((d) => (
              <th
                key={d}
                scope="col"
                className="border-b border-r border-b-outline-variant border-r-outline-variant/60 bg-card-head py-3 text-label-md uppercase tracking-wider text-on-surface-variant last:border-r-0"
              >
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0].date}>
              {week.map(({ date, inMonth }) => {
                const text = planner.notes[date];
                const hasNote = !!text?.trim();
                const { timed, untimed } = countTasks(planner, date);
                const label = formatDay(date, { weekday: 'long', month: 'long', day: 'numeric' });
                return (
                  <td
                    key={date}
                    className={`border-b border-r border-outline-variant/60 p-0 align-top transition-colors last:border-r-0 [tr:last-child_&]:border-b-0 ${
                      inMonth ? '' : 'text-on-surface-variant/80'
                    } ${
                      selected === date
                        ? 'bg-secondary-container/60'
                        : date === today
                          ? 'bg-secondary-container/25 hover:bg-secondary-container/40'
                          : 'hover:bg-card-head'
                    } ${flash?.id === date ? 'outline outline-2 -outline-offset-2 outline-primary' : ''}`}
                  >
                    <div className="flex h-28 flex-col">
                      <div className="flex items-start justify-between">
                      <button
                        type="button"
                        onClick={() => openDay(date)}
                        aria-label={`Open ${label}`}
                        className={`m-1 flex h-6 min-w-6 items-center self-start rounded-sm font-mono text-mono-sm tabular-nums hover:underline sm:m-2 ${
                          date === today ? 'justify-center bg-primary text-on-primary' : 'px-1 sm:px-0'
                        }`}
                      >
                        {Number(date.slice(8))}
                      </button>
                      <div className="flex items-center">
                      {hasNote && (
                        <span role="img" aria-label="has a note" className="mt-1.5 text-on-surface-variant">
                          <Icon name="note" className="h-3.5 w-3.5" />
                        </span>
                      )}
                      {(timed > 0 || untimed > 0) && (
                        <span
                          role="img"
                          aria-label={[timed && `${timed} timed`, untimed && `${untimed} untimed`].filter(Boolean).join(', ') + ' tasks'}
                          className="m-1 mt-1.5 flex items-center gap-1 font-mono text-mono-sm tabular-nums text-on-surface-variant sm:m-2 sm:gap-1.5"
                        >
                          {timed > 0 && (
                            <span aria-hidden className="flex items-center gap-0.5">
                              <Icon name="clock" className="hidden h-3.5 w-3.5 sm:block" />
                              {timed}
                            </span>
                          )}
                          {untimed > 0 && (
                            <span aria-hidden className="flex items-center gap-0.5">
                              <Icon name="list" className="hidden h-3.5 w-3.5 sm:block" />
                              {untimed}
                            </span>
                          )}
                        </span>
                      )}
                      </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelection({ date, focus: true })}
                        aria-label={`Notes for ${label}${text ? `: ${text}` : ', empty'}`}
                        aria-pressed={selected === date}
                        className="flex min-h-0 flex-1 flex-col overflow-hidden px-1 pb-1 text-left text-body-sm focus-visible:-outline-offset-2 sm:px-2 sm:pb-2"
                      >
                        <span className="hidden whitespace-pre-line sm:line-clamp-4 print:line-clamp-none">{text}</span>
                        {text && <span aria-hidden className="ml-1 block h-1.5 w-1.5 rounded-full bg-primary sm:hidden" />}
                      </button>
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      {selected && (
        <div
          ref={editor}
          className={`mt-4 rounded-md border border-outline-variant/60 p-4 shadow-ambient transition-colors print:hidden ${
            flash?.id === selected ? 'bg-secondary-container/50' : 'bg-card'
          }`}
        >
          <div className="flex items-baseline justify-between">
            <label htmlFor="month-note" className="text-label-lg">
              Notes for {formatDay(selected)}
            </label>
            <button type="button" className="min-h-9 rounded px-2 text-label-md text-on-surface-variant hover:text-primary sm:min-h-0" onClick={() => setSelection(null)}>
              Close
            </button>
          </div>
          <textarea
            id="month-note"
            className="mt-2 h-28 w-full resize-y rounded border border-outline bg-card p-2 text-body-md focus:border-primary"
            value={note}
            disabled={disabled}
            autoFocus={selection?.focus}
            onBlur={() => (noteSession.current = newId())}
            onChange={(e) => {
              const text = e.target.value; // read now: edits can be replayed later
              update((p) => setNote(p, selected, text), noteSession.current);
            }}
          />
        </div>
      )}
    </section>
  );
}
