// Undo/redo as ordinary replayable edits: each step names one task or note and the values on both
// sides of the change. Steps are applied compare-and-set, so synced data is never rolled back.
import { addTask, deleteTask, patchTask, setNote, type Planner, type Task } from './planner';
import type { SyncEngine } from './sync';

export type Change =
  | { kind: 'task'; id: string; before: Task | null; after: Task | null }
  | { kind: 'note'; date: string; before: string; after: string };

type Edit = (p: Planner) => Planner;
type Step = Change & { session?: string };

export interface Outcome {
  message: string;
  /** Where to go; absent if nothing was changed. `highlight` is a task id or note date. */
  at?: { view: 'day' | 'month'; date: string; highlight: string | null };
}

// Both sides, because `pinned` is optional.
// The log is not part of what undo compares or restores: undoing is itself a logged modification.
const keysOf = (a: Task, b: Task) => (Object.keys({ ...a, ...b }) as (keyof Task)[]).filter((k) => k !== 'log');
const equal = (a: Task | string | null, b: Task | string | null) =>
  a && b && typeof a === 'object' && typeof b === 'object' ? keysOf(a, b).every((k) => a[k] === b[k]) : a === b;

/** The single task or note that differs between two planners. */
function diff(a: Planner, b: Planner): Change | null {
  for (const date of new Set([...Object.keys(a.notes), ...Object.keys(b.notes)])) {
    const [before, after] = [a.notes[date] ?? '', b.notes[date] ?? ''];
    if (before !== after) return { kind: 'note', date, before, after };
  }
  const old = new Map(a.tasks.map((t) => [t.id, t]));
  for (const after of b.tasks) {
    const before = old.get(after.id) ?? null;
    old.delete(after.id);
    if (!equal(before, after)) return { kind: 'task', id: after.id, before, after };
  }
  const [gone] = old.values();
  return gone ? { kind: 'task', id: gone.id, before: gone, after: null } : null;
}

/**
 * Edit taking the affected item from `before` to `after`. Does nothing if the item is missing or
 * no longer holds the `before` values. A rollover since then does not count as a change.
 */
export function transition(c: Change, at = new Date().toISOString()): Edit {
  return (p) => {
    if (c.kind === 'note') return (p.notes[c.date] ?? '') === c.before ? setNote(p, c.date, c.after) : p;
    const { id, before, after } = c;
    const cur = p.tasks.find((t) => t.id === id);
    if (!before) return !cur && after ? addTask(p, after, at) : p;
    if (!cur) return p;
    const rolled = !before.done && !before.pinned && cur.carriedOver && cur.date > before.date;
    const expected = rolled ? { ...before, date: cur.date, carriedOver: true } : before;
    if (!after) return equal(cur, expected) ? deleteTask(p, id) : p;
    const keys = keysOf(before, after).filter((k) => before[k] !== after[k] || (rolled && (k === 'date' || k === 'carriedOver')));
    if (keys.some((k) => cur[k] !== expected[k])) return p;
    return patchTask(p, id, Object.fromEntries(keys.map((k) => [k, after[k]])), at);
  };
}

function describe(c: Change): string {
  if (c.kind === 'note') return `the note for ${c.date}`;
  const { before, after } = c;
  const name = `“${(after ?? before)!.title}”`;
  if (!before) return `adding ${name}`;
  if (!after) return `deleting ${name}`;
  if (before.done !== after.done) return `${after.done ? 'ticking' : 'unticking'} ${name}`;
  if (before.title !== after.title) return `renaming ${name}`;
  if (before.date !== after.date) return `moving ${name}`;
  return `the time change of ${name}`;
}

/** In memory only: lost on reload. */
export class History {
  private past: Step[] = [];
  private future: Step[] = [];

  constructor(private engine: SyncEngine) {}

  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }

  /** A user edit. Consecutive edits of one item with the same `session` become one step. */
  edit(fn: Edit, session?: string) {
    const prev = this.engine.getState().planner;
    this.engine.update(fn);
    const change = diff(prev, this.engine.getState().planner);
    if (!change) return;
    this.future = [];
    const top = this.past.at(-1);
    const continues =
      session &&
      top?.session === session &&
      (top.kind === 'note' ? change.kind === 'note' && top.date === change.date : change.kind === 'task' && top.id === change.id) &&
      equal(top.after, change.before);
    if (!continues) {
      this.past.push({ ...change, session });
      return;
    }
    top.after = change.after;
    if (equal(top.before, top.after)) this.past.pop();
  }

  undo(): Outcome | null {
    return this.step(this.past, this.future, 'undo');
  }
  redo(): Outcome | null {
    return this.step(this.future, this.past, 'redo');
  }

  private step(from: Step[], to: Step[], dir: 'undo' | 'redo'): Outcome | null {
    const step = from.at(-1);
    if (!step || !this.engine.canEdit) return null;
    from.pop();
    const c = (dir === 'undo' ? { ...step, before: step.after, after: step.before } : step) as Change;
    const prev = this.engine.getState().planner;
    const fn = transition(c);
    this.engine.update(fn);
    // A step that no longer applies is dropped.
    if (this.engine.getState().planner === prev)
      return { message: `Could not ${dir} ${describe(step)}: it has changed or is gone.` };
    to.push({ ...step, session: undefined });
    const message = `${dir === 'undo' ? 'Undid' : 'Redid'} ${describe(step)}.`;
    if (c.kind === 'note') return { message, at: { view: 'month', date: c.date, highlight: c.date } };

    this.engine.rollover(); // now rather than on the next timer tick, so we land where the task ends up
    const task = this.engine.getState().planner.tasks.find((t) => t.id === c.id);
    if (!task) {
      const was = prev.tasks.find((t) => t.id === c.id)!;
      return { message, at: { view: 'day', date: was.date, highlight: null } };
    }
    const carried = c.after && task.date !== c.after.date;
    return {
      message: carried ? `${message} It is unfinished and past, so it carried over to today.` : message,
      at: { view: 'day', date: task.date, highlight: task.id },
    };
  }

  /** Steps belong to the data they were made on. */
  clear() {
    this.past = [];
    this.future = [];
  }

  /** Delete everything; the engine backs it up first. Clears both stacks if it happened. */
  async deleteAll(): Promise<string | null> {
    const error = await this.engine.deleteAll();
    if (!error) this.clear();
    return error;
  }

  /** Import replaces everything, so it clears both stacks (not if it fails or is cancelled). */
  importText(text: string): string | null {
    const prev = this.engine.getState().planner;
    const error = this.engine.importText(text);
    if (this.engine.getState().planner !== prev) this.clear();
    return error;
  }
}
