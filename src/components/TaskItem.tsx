import { useEffect, useRef, useState } from 'react';
import { addDays, isValidISODate, plannerWindow, todayISO } from '../lib/dates';
import { deleteTask, moveTask, newId, patchTask, trimTaskLog, type Planner, type Task } from '../lib/planner';
import { formatDay, formatTime, type Flash } from './format';
import { Icon } from './Icon';
import { TaskInfoDialog } from './TaskInfoDialog';

interface Props {
  task: Task;
  disabled: boolean;
  flash: Flash | null;
  update: (fn: (p: Planner) => Planner, session?: string) => void;
  notify: (message: string) => void;
}

const btn =
  'inline-flex items-center justify-center gap-1 rounded p-1 text-label-md text-on-surface-variant transition-colors hover:text-primary disabled:opacity-40 touch:min-h-11 touch:min-w-9';

export function TaskItem({ task, disabled, flash, update, notify }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);
  const [pickingTime, setPickingTime] = useState(false);
  const [info, setInfo] = useState(false);
  const [dateDraft, setDateDraft] = useState<string | null>(null); // date picker open
  const timeSession = useRef(''); // one undo step per opening of the time picker
  const row = useRef<HTMLLIElement>(null);
  const today = todayISO();
  const past = task.date < today; // muted, still >= 4.5:1 (on-surface-variant)
  const win = plannerWindow(today); // dates outside it are archived: never move a task there
  useEffect(() => {
    if (flash) row.current?.scrollIntoView({ block: 'center' });
  }, [flash]);
  const patch = (p: Partial<Task>, session?: string) => {
    const at = new Date().toISOString(); // read now: edits can be replayed later
    update((pl) => patchTask(pl, task.id, p, at), session);
  };

  /** Stays on the current page; the status line says where the task went. */
  const moveTo = (date: string) => {
    const today = todayISO(); // read now: edits can be replayed later
    const { first, last } = plannerWindow(today);
    if (disabled || date === task.date || !isValidISODate(date) || date < first || date > last) return;
    const at = new Date().toISOString();
    update((p) => moveTask(p, task.id, date, today, at));
    const year = date.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' as const } : {};
    const where = formatDay(date, { weekday: 'short', month: 'short', day: 'numeric', ...year });
    const stays = date < today && !task.done ? ' It stays there: past days do not carry it over once moved.' : '';
    notify(`Moved “${task.title}” to ${where}.${stays}`);
  };
  const dateOpen = useRef(false); // Enter then blur must move once
  const closeDate = (commit: boolean) => {
    if (!dateOpen.current) return;
    dateOpen.current = false;
    if (commit && dateDraft) moveTo(dateDraft);
    setDateDraft(null);
  };

  const saveTitle = () => {
    setEditing(false);
    const title = draft.trim();
    if (title && title !== task.title) patch({ title });
  };

  return (
    <li
      ref={row}
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 py-4 transition-colors touch:gap-y-0 touch:py-2 ${flash ? 'bg-secondary-container/50' : ''}`}
    >
      <input
        type="checkbox"
        className="checkbox"
        checked={task.done}
        disabled={disabled}
        onChange={(e) => patch({ done: e.target.checked })}
        aria-label={`Done: ${task.title}`}
      />
      {editing ? (
        <input
          className="min-w-0 flex-1 border-b-2 border-primary bg-transparent text-body-lg outline-none touch:min-h-11"
          value={draft}
          autoFocus
          aria-label="Edit task"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={saveTitle}
          onKeyDown={(e) => {
            if (e.key === 'Enter') saveTitle();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
      ) : (
        <button
          type="button"
          className={`min-w-0 flex-1 break-words text-left text-body-lg touch:min-h-11 touch:py-2.5 line-through transition-[text-decoration-color,color] ${
            task.done ? 'text-on-surface-variant decoration-current' : `decoration-transparent ${past ? 'text-on-surface-variant' : ''}`
          }`}
          disabled={disabled}
          title="Edit"
          onClick={() => {
            setDraft(task.title);
            setEditing(true);
          }}
        >
          {task.title}
        </button>
      )}
      {/* own line on phones, so the title keeps its width */}
      <span className="order-2 flex w-full flex-wrap items-center gap-x-1 gap-y-1 pl-8 sm:order-none sm:w-auto sm:gap-x-3 sm:pl-0 touch:pl-9 sm:touch:pl-0">
        {task.carriedOver && (
          <span className="rounded-full bg-secondary-container px-2 py-0.5 text-label-md text-on-secondary-container">↳ carried over</span>
        )}
        {pickingTime ? (
          <input
            type="time"
            className="field"
            value={task.time ?? ''}
            autoFocus
            aria-label={`Time for ${task.title}`}
            onChange={(e) => patch({ time: e.target.value || null }, timeSession.current)}
            onBlur={() => setPickingTime(false)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === 'Escape') && setPickingTime(false)}
          />
        ) : (
          <button
            type="button"
            className={
              task.time
                ? `group inline-flex items-center rounded-full disabled:opacity-40 touch:min-h-11 ${past ? 'text-on-surface-variant' : 'text-primary'}`
                : btn
            }
            disabled={disabled}
            onClick={() => {
              timeSession.current = newId();
              setPickingTime(true);
            }}
            aria-label={task.time ? `Time ${formatTime(task.time)}, change` : `Set time for ${task.title}`}
          >
            {task.time ? (
              <span className="rounded-full bg-surface-container px-2 py-0.5 font-mono text-mono-sm tabular-nums group-hover:bg-secondary-container/50">
                {formatTime(task.time)}
              </span>
            ) : (
              '+ time'
            )}
          </button>
        )}
        {dateDraft !== null ? (
          <input
            type="date"
            className="field"
            value={dateDraft}
            min={win.first}
            max={win.last}
            autoFocus
            aria-label={`New date for ${task.title} (Enter to move, Escape to cancel)`}
            onChange={(e) => setDateDraft(e.target.value)}
            onBlur={() => closeDate(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') {
                e.preventDefault();
                closeDate(e.key === 'Enter');
              }
            }}
          />
        ) : (
          <button
            type="button"
            className={btn}
            disabled={disabled}
            onClick={() => {
              dateOpen.current = true;
              setDateDraft(task.date);
            }}
            aria-label={`Change date of ${task.title}`}
          >
            Date…
          </button>
        )}
        {!task.done && (
          <>
            <button
              type="button"
              className={btn}
              disabled={disabled || task.date <= win.first}
              onClick={() => moveTo(addDays(task.date, -1))}
              aria-label={`Move ${task.title} to previous day`}
            >
              <Icon name="arrowLeft" className="h-3.5 w-3.5" />
              Previous
            </button>
            <button
              type="button"
              className={btn}
              disabled={disabled || task.date >= win.last}
              onClick={() => moveTo(addDays(task.date, 1))}
              aria-label={`Push ${task.title} to tomorrow`}
            >
              <Icon name="arrowRight" className="h-3.5 w-3.5" />
              Tomorrow
            </button>
          </>
        )}
      </span>
      {/* beside the title on phones, last on wider screens */}
      <button
        type="button"
        className="order-1 grid h-6 w-6 shrink-0 place-items-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container hover:text-primary sm:order-none touch:h-11 touch:w-11"
        onClick={() => setInfo(true)}
        aria-label="Task info"
      >
        <Icon name="info" className="h-4 w-4" />
      </button>
      <TaskInfoDialog
        open={info}
        task={task}
        disabled={disabled}
        onClose={() => setInfo(false)}
        onClearLog={() => update((p) => trimTaskLog(p, task.id))}
        onDelete={() => {
          setInfo(false);
          update((p) => deleteTask(p, task.id));
        }}
      />
    </li>
  );
}
