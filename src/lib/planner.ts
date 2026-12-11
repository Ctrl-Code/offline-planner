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
    const { id, title, date, time, done, carriedOver, createdAt, pinned } = task;
    tasks.push({ id, title, date, time, done, carriedOver, createdAt, ...(pinned && { pinned }) });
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

export function rollover(p: Planner, today: string): Planner {
  const due = (t: Task) => !t.done && !t.pinned && t.date < today;
  if (!p.tasks.some(due)) return p;
  return { ...p, tasks: p.tasks.map((t) => (due(t) ? { ...t, date: today, carriedOver: true } : t)) };
}

export const addTask = (p: Planner, task: Task): Planner => ({ ...p, tasks: [...p.tasks, task] });

export function patchTask(p: Planner, id: string, patch: Partial<Omit<Task, 'id'>>): Planner {
  return { ...p, tasks: p.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
}

/** A move by the user. An unfinished task moved into the past is pinned there; any other move unpins. */
export const moveTask = (p: Planner, id: string, date: string, today: string): Planner => ({
  ...p,
  tasks: p.tasks.map((t) => (t.id === id ? { ...t, date, carriedOver: false, pinned: (date < today && !t.done) || undefined } : t)),
});

export const deleteTask = (p: Planner, id: string): Planner => ({ ...p, tasks: p.tasks.filter((t) => t.id !== id) });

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

// ---------- comparing versions ----------

/** Same tasks and notes, ignoring `updatedAt` and key order. */
export const sameData = (a: Planner, b: Planner) => {
  const key = (p: Planner) => {
    const r = parsePlanner(serialize(p)); // rebuilds objects in the validator's key order
    return JSON.stringify(r.ok ? [r.planner.tasks, r.planner.notes] : p);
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
