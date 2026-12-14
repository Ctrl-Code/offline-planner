import { useEffect, useRef, useState } from 'react';
import { addMonths, clampToWindow, monthGrid, plannerWindow } from '../lib/dates';
import { countTasks, nearestActiveMonth, type Planner } from '../lib/planner';
import { Icon } from './Icon';
import { NoteDialog } from './NoteDialog';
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
  const [noteDate, setNoteDate] = useState<string | null>(null);
  const flashCell = useRef<HTMLTableCellElement>(null);
  useEffect(() => {
    if (flash) flashCell.current?.scrollIntoView({ block: 'center' });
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
        className="flex min-h-9 items-center gap-1 rounded px-2 text-label-md text-primary touch:min-h-11 hover:bg-card-head"
      >
        {dir < 0 && <Icon name="chevronLeft" />}
        <span className="tabular-nums">{[name, ...parts].join(' · ')}</span>
        {dir > 0 && <Icon name="chevronRight" />}
      </button>
    );
  };
  const prev = jump(-1);
  const next = jump(1);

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
                const counts = [timed && `${timed} timed`, untimed && `${untimed} untimed`].filter(Boolean).join(', ');
                return (
                  <td
                    key={date}
                    ref={flash?.id === date ? flashCell : undefined}
                    className={`border-b border-r border-outline-variant/60 p-0 align-top last:border-r-0 [tr:last-child_&]:border-b-0 ${
                      inMonth ? '' : 'text-on-surface-variant/80'
                    } ${date === today ? 'bg-secondary-container/25' : ''} ${flash?.id === date ? 'outline outline-2 -outline-offset-2 outline-primary' : ''}`}
                  >
                    {/* Top half opens the day, bottom half opens its notes. */}
                    <div className="flex h-28 flex-col">
                      <button
                        type="button"
                        onClick={() => openDay(date)}
                        aria-label={`Open ${label}${counts && `, ${counts} tasks`}`}
                        className="flex h-14 shrink-0 flex-col items-start justify-start gap-x-1 border-b border-outline-variant/60 px-1 pt-0.5 font-mono text-mono-sm tabular-nums transition-colors hover:bg-secondary-container/40 focus-visible:-outline-offset-2 sm:h-auto sm:min-h-11 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-2 sm:pt-0"
                      >
                        <span className={date === today ? 'flex h-5 min-w-5 sm:h-6 sm:min-w-6 items-center justify-center rounded-sm bg-primary text-on-primary' : ''}>
                          {Number(date.slice(8))}
                        </span>
                        {counts && (
                          <span className="flex flex-col text-on-surface-variant sm:flex-row sm:items-center sm:gap-1.5">
                            {timed > 0 && (
                              <span className="flex items-center gap-0.5">
                                <Icon name="clock" className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                                {timed}
                              </span>
                            )}
                            {untimed > 0 && (
                              <span className="flex items-center gap-0.5">
                                <Icon name="list" className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                                {untimed}
                              </span>
                            )}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoteDate(date)}
                        aria-label={`Notes for ${label}${hasNote ? `: ${text}` : ', empty'}`}
                        aria-haspopup="dialog"
                        className="flex min-h-0 flex-1 items-start gap-1 overflow-hidden p-1 text-left text-body-sm transition-colors hover:bg-secondary-container/40 focus-visible:-outline-offset-2 sm:px-2"
                      >
                        {hasNote && (
                          <>
                            <Icon name="note" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-on-surface-variant" />
                            <span className="hidden min-w-0 whitespace-pre-line break-words sm:line-clamp-3 print:line-clamp-none">{text}</span>
                          </>
                        )}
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

      <NoteDialog date={noteDate} planner={planner} disabled={disabled} update={update} onClose={() => setNoteDate(null)} />
    </section>
  );
}
