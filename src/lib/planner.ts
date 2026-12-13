import { isValidISODate } from './dates';
import { isValidTime } from './time';

export interface Task {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string | null; // HH:MM
  done: boolean;
  carriedOver: boolean;
  createdAt: number;
  /** Deliberately moved to a past day: rollover leaves it there. */
  pinned?: boolean;
  /** Modification log, oldest first. Absent in older files. */
  log?: LogEntry[];
}

export interface LogEntry {
  at: string; // ISO timestamp, taken when the edit was made
  action: string;
  [detail: string]: unknown;
}

export interface Planner {
  version: 1;
  /** Time of the last change to planner data (ms). 0 = never changed. */
  updatedAt: number;
  tasks: Task[];
  notes: Record<string, string>; // date -> note
}

export const newId = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`; // randomUUID needs a secure context

export const emptyPlanner = (): Planner => ({ version: 1, updatedAt: 0, tasks: [], notes: {} });

export const isEmptyPlanner = (p: Planner) => p.tasks.length === 0 && Object.keys(p.notes).length === 0;

export const serialize = (p: Planner) => JSON.stringify(p, null, 2);

// ---------- validation (trust boundary: file, import, local storage) ----------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function taskError(t: unknown, i: number): string | null {
  const at = `tasks[${i}]`;
  if (!isObj(t)) return `${at} is not an object`;
  if (typeof t.id !== 'string' || !t.id) return `${at}.id must be a non-empty string`;
  if (typeof t.title !== 'string') return `${at}.title must be a string`;
  if (typeof t.date !== 'string' || !isValidISODate(t.date)) return `${at}.date must be YYYY-MM-DD`;
  if (t.time !== null && (typeof t.time !== 'string' || !isValidTime(t.time))) return `${at}.time must be HH:MM or null`;
  if (typeof t.done !== 'boolean') return `${at}.done must be a boolean`;
  if (typeof t.carriedOver !== 'boolean') return `${at}.carriedOver must be a boolean`;
  if (t.pinned !== undefined && typeof t.pinned !== 'boolean') return `${at}.pinned must be a boolean`;
  if (typeof t.createdAt !== 'number' || !Number.isFinite(t.createdAt)) return `${at}.createdAt must be a number`;
  if (t.log !== undefined && !(Array.isArray(t.log) && t.log.every((e) => isObj(e) && typeof e.at === 'string' && typeof e.action === 'string')))
    return `${at}.log must be an array of {at, action}`;
  return null;
}

/** Returns a clean Planner (unknown keys dropped) or an error message. */
export function validatePlanner(data: unknown): { ok: true; planner: Planner } | { ok: false; error: string } {
  const fail = (error: string) => ({ ok: false as const, error });
  if (!isObj(data)) return fail('not a JSON object');
  if (data.version !== 1) return fail('unsupported version');
  if (typeof data.updatedAt !== 'number' || !Number.isFinite(data.updatedAt) || data.updatedAt < 0) return fail('updatedAt must be a number');
  if (!Array.isArray(data.tasks)) return fail('tasks must be an array');
  if (!isObj(data.notes)) return fail('notes must be an object');
  const ids = new Set<string>();
  const tasks: Task[] = [];
  for (const [i, t] of data.tasks.entries()) {
    const err = taskError(t, i);
    if (err) return fail(err);
    const task = t as unknown as Task;
    if (ids.has(task.id)) return fail(`duplicate task id ${task.id}`);
    ids.add(task.id);
    const { id, title, date, time, done, carriedOver, createdAt, pinned, log } = task;
    tasks.push({ id, title, date, time, done, carriedOver, createdAt, ...(pinned && { pinned }), ...(log && { log }) });
  }
  const notes: Record<string, string> = {};
  for (const [k, v] of Object.entries(data.notes)) {
    if (!isValidISODate(k) || typeof v !== 'string') return fail(`invalid note for ${k}`);
    notes[k] = v;
  }
  return { ok: true, planner: { version: 1, updatedAt: data.updatedAt, tasks, notes } };
}

export function parsePlanner(text: string) {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false as const, error: 'not valid JSON' };
  }
  return validatePlanner(data);
}

// ---------- pure edits (return the same object when nothing changes) ----------

const withLog = (t: Task, ...entries: LogEntry[]): Task => ({ ...t, log: [...(t.log ?? []), ...entries] });

/** Not a user edit: callers do not bump `updatedAt`, but the task's own log records it. */
export function rollover(p: Planner, today: string, at = new Date().toISOString()): Planner {
  const due = (t: Task) => !t.done && !t.pinned && t.date < today;
  if (!p.tasks.some(due)) return p;
  return {
    ...p,
    tasks: p.tasks.map((t) => (due(t) ? withLog({ ...t, date: today, carriedOver: true }, { at, action: 'carried over', from: t.date, to: today }) : t)),
  };
}

// `at` (ISO time) is always passed in: an edit may be replayed later and must log when it was made.
// With `today`, an unfinished task created on a past day is pinned there (else rollover would carry it to today).
export const addTask = (p: Planner, task: Task, at: string, today?: string): Planner => ({
  ...p,
  tasks: [
    ...p.tasks,
    task.log ? task : withLog(today && task.date < today && !task.done ? { ...task, pinned: true } : task, { at, action: 'created' }), // a restored task keeps its log
  ],
});

export function patchTask(p: Planner, id: string, patch: Partial<Omit<Task, 'id'>>, at: string): Planner {
  const entries = (t: Task): LogEntry[] => {
    const e: LogEntry[] = [];
    if (patch.title !== undefined && patch.title !== t.title) e.push({ at, action: 'text edited', from: t.title, to: patch.title });
    if (patch.time !== undefined && patch.time !== t.time) e.push({ at, action: 'time changed', from: t.time, to: patch.time });
    if (patch.done !== undefined && patch.done !== t.done) e.push({ at, action: patch.done ? 'marked done' : 'marked not done' });
    if (patch.date !== undefined && patch.date !== t.date) e.push({ at, action: 'moved', from: t.date, to: patch.date });
    return e;
  };
  return {
    ...p,
    tasks: p.tasks.map((t) => {
      if (t.id !== id) return t;
      const next = withLog({ ...t, ...patch }, ...entries(t));
      const [last, prev] = [next.log!.at(-1), next.log!.at(-2)];
      // dragging a time picker is one change: fold it into the previous entry
      if (last?.action === 'time changed' && prev?.action === 'time changed' && prev.to === last.from) {
        next.log = [...next.log!.slice(0, -2), { ...last, from: prev.from }];
      }
      return next;
    }),
  };
}

/** A move by the user. An unfinished task moved into the past is pinned there; any other move unpins. */
export const moveTask = (p: Planner, id: string, date: string, today: string, at: string): Planner => ({
  ...p,
  tasks: p.tasks.map((t) =>
    t.id === id
      ? withLog({ ...t, date, carriedOver: false, pinned: (date < today && !t.done) || undefined }, { at, action: 'moved', from: t.date, to: date })
      : t,
  ),
});

export const deleteTask = (p: Planner, id: string): Planner => ({ ...p, tasks: p.tasks.filter((t) => t.id !== id) });

const longLog = (t: Task) => (t.log?.length ?? 0) > 1;
const trimmed = (t: Task): Task => ({ ...t, log: t.log!.slice(-1) });

/** Keep only the last log entry of one task. Returns `p` itself if nothing changes. */
export const trimTaskLog = (p: Planner, id: string): Planner =>
  p.tasks.some((t) => t.id === id && longLog(t)) ? { ...p, tasks: p.tasks.map((t) => (t.id === id ? trimmed(t) : t)) } : p;

/** Keep only the last log entry of every task. Returns `p` itself if nothing changes. */
export const trimLogs = (p: Planner): Planner => (p.tasks.some(longLog) ? { ...p, tasks: p.tasks.map((t) => (longLog(t) ? trimmed(t) : t)) } : p);

export function setNote(p: Planner, date: string, text: string): Planner {
  const notes = { ...p.notes };
  if (text) notes[date] = text;
  else delete notes[date];
  return { ...p, notes };
}

/** Untimed tasks in insertion order, then timed tasks chronologically. */
export function tasksForDay(p: Planner, date: string) {
  const day = p.tasks.filter((t) => t.date === date);
  return {
    untimed: day.filter((t) => !t.time).sort((a, b) => a.createdAt - b.createdAt),
    timed: day.filter((t) => t.time).sort((a, b) => a.time!.localeCompare(b.time!) || a.createdAt - b.createdAt),
  };
}

/** All tasks on a date (done or not): timed = has a time. */
export function countTasks(p: Planner, date: string) {
  let timed = 0;
  let untimed = 0;
  for (const t of p.tasks) if (t.date === date) t.time ? timed++ : untimed++;
  return { timed, untimed };
}

/** Nearest month before (-1) or after (1) `month` (any date in it) that has tasks or non-blank notes, optionally only within [first, last] (dates; compared by month). */
export function nearestActiveMonth(p: Planner, month: string, dir: -1 | 1, within?: { first: string; last: string }): { month: string; tasks: number; notes: number } | null {
  const from = month.slice(0, 7);
  const found = new Map<string, { tasks: number; notes: number }>();
  const bump = (date: string, key: 'tasks' | 'notes') => {
    const m = date.slice(0, 7);
    if (within && (m < within.first.slice(0, 7) || m > within.last.slice(0, 7))) return;
    if (dir * m.localeCompare(from) <= 0) return;
    const c = found.get(m) ?? { tasks: 0, notes: 0 };
    c[key]++;
    found.set(m, c);
  };
  for (const t of p.tasks) bump(t.date, 'tasks');
  for (const [d, n] of Object.entries(p.notes)) if (n.trim()) bump(d, 'notes');
  const months = [...found.keys()].sort();
  const m = dir < 0 ? months[months.length - 1] : months[0];
  return m ? { month: m, ...found.get(m)! } : null;
}

// ---------- comparing versions ----------

/** Same tasks and notes, ignoring `updatedAt` and key order. */
export const sameData = (a: Planner, b: Planner) => {
  const key = (p: Planner) => {
    const r = parsePlanner(serialize(p)); // rebuilds objects in the validator's key order
    // the log records when edits happened, so two devices may differ only in it
    return JSON.stringify(r.ok ? [r.planner.tasks.map(({ log, ...t }) => t), r.planner.notes] : p);
  };
  return key(a) === key(b);
};

// ---------- newest wins (used when there is no shared history with the file) ----------

export type SyncDecision =
  | { kind: 'write' } // file empty or older: write local
  | { kind: 'adopt'; planner: Planner } // file newer: load it
  | { kind: 'same' }
  | { kind: 'corrupt'; error: string }; // never overwrite

export function decideSync(local: Planner, fileText: string): SyncDecision {
  if (!fileText.trim()) return { kind: 'write' };
  const r = parsePlanner(fileText);
  if (!r.ok) return { kind: 'corrupt', error: r.error };
  if (r.planner.updatedAt > local.updatedAt) return { kind: 'adopt', planner: r.planner };
  if (r.planner.updatedAt === local.updatedAt) return { kind: 'same' };
  return { kind: 'write' };
}

/**
 * Linking: an existing non-empty file is loaded, never replaced by an empty planner.
 * If this device holds newer, non-empty data the user must choose ('ask').
 */
export function decideLink(local: Planner, fileText: string): SyncDecision | { kind: 'ask'; planner: Planner } {
  const d = decideSync(local, fileText);
  if (d.kind !== 'write' || !fileText.trim()) return d;
  const file = (parsePlanner(fileText) as { planner: Planner }).planner;
  if (isEmptyPlanner(local) && !isEmptyPlanner(file)) return { kind: 'adopt', planner: file };
  return isEmptyPlanner(file) ? d : { kind: 'ask', planner: file };
}
