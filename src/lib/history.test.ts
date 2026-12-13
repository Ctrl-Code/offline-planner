import { beforeEach, describe, expect, it, vi } from 'vitest';
import { History } from './history';
import { addTask, deleteTask, emptyPlanner, moveTask, patchTask, serialize, setNote, trimLogs, trimTaskLog, type Planner, type Task } from './planner';
import { SyncEngine, type SyncFile } from './sync';

const TODAY = '2026-12-11';
const task = (id: string, over: Partial<Task> = {}): Task => ({
  id,
  title: id,
  date: TODAY,
  time: null,
  done: false,
  carriedOver: false,
  createdAt: 1,
  ...over,
});

let clock = 1000;
let file: SyncFile & { content: string };
let engine: SyncEngine;
let history: History;

const planner = () => engine.getState().planner;
const get = (id: string) => planner().tasks.find((t) => t.id === id);
const idle = () => vi.waitFor(() => expect(engine.busy).toBe(false));
const add = (t: Task) => history.edit((p) => addTask(p, t, '2026-12-11T10:00:00.000Z'));
const patch = (id: string, over: Partial<Task>, session?: string) => history.edit((p) => patchTask(p, id, over, '2026-12-11T10:00:00.000Z'), session);
const del = (id: string) => history.edit((p) => deleteTask(p, id));
const note = (text: string, session: string) => history.edit((p) => setNote(p, TODAY, text), session);

/** Another device writes a newer file; this one adopts it. */
async function adopt(change: (p: Planner) => Planner) {
  await idle();
  clock += 1000;
  file.content = serialize({ ...change(JSON.parse(file.content || serialize(emptyPlanner()))), updatedAt: clock });
  engine.sync();
  await idle();
}

beforeEach(async () => {
  clock = 1000;
  file = {
    name: 'planner.json',
    content: '',
    read: async () => file.content,
    write: async (t) => void (file.content = t),
    requestPermission: async () => true,
  };
  engine = new SyncEngine({
    local: { load: async () => null, save: async () => {}, backup: async () => {}, listBackups: async () => [], deleteBackup: async () => {} },
    links: { restore: async () => ({ file, granted: true }), remember: async () => {}, forget: async () => {} },
    today: () => TODAY,
    now: () => ++clock,
    confirm: () => true,
  });
  history = new History(engine);
  await engine.start();
});

describe('undo and redo', () => {
  it('reverses and repeats add, tick, rename, time, push and delete', () => {
    const fields = () => planner().tasks.map(({ log, ...t }) => t); // undo is logged, so logs differ
    const states = [fields()];
    const edits = [
      () => add(task('a')),
      () => patch('a', { done: true }),
      () => patch('a', { done: false }),
      () => patch('a', { title: 'renamed' }),
      () => patch('a', { time: '09:00' }),
      () => patch('a', { date: '2026-12-12' }),
      () => del('a'),
    ];
    for (const e of edits) {
      e();
      states.push(fields());
    }
    for (let i = edits.length - 1; i >= 0; i--) {
      history.undo();
      expect(fields()).toEqual(states[i]);
    }
    expect(history.canUndo).toBe(false);
    for (let i = 1; i <= edits.length; i++) {
      history.redo();
      expect(fields()).toEqual(states[i]);
    }
    expect(history.canRedo).toBe(false);
  });

  it('says where the change lives', () => {
    add(task('a'));
    patch('a', { date: '2026-12-12' });
    expect(history.undo()?.at).toEqual({ view: 'day', date: TODAY, highlight: 'a' });
    expect(history.redo()?.at).toEqual({ view: 'day', date: '2026-12-12', highlight: 'a' });
    history.undo();
    expect(history.undo()?.at).toEqual({ view: 'day', date: TODAY, highlight: null });
    note('n', 's');
    expect(history.undo()?.at).toEqual({ view: 'month', date: TODAY, highlight: TODAY });
  });

  it('makes one step per note editing session', () => {
    for (const text of ['h', 'he', 'hey']) note(text, 'first');
    note('hey!', 'second');
    history.undo();
    expect(planner().notes[TODAY]).toBe('hey');
    history.undo();
    expect(planner().notes).toEqual({});
    expect(history.canUndo).toBe(false);
  });

  it('drops a session that ends where it started, and never extends an undone one', () => {
    note('x', 's');
    note('', 's');
    expect(history.canUndo).toBe(false);
    note('a', 't');
    history.undo();
    history.redo();
    note('ab', 't');
    history.undo();
    expect(planner().notes[TODAY]).toBe('a');
  });

  it('a new edit clears redo; rollover is not a step', () => {
    add(task('a'));
    history.undo();
    add(task('old', { date: '2026-12-01' }));
    expect(history.canRedo).toBe(false);
    engine.rollover();
    history.undo(); // the add, although the task has since been carried over
    expect(planner().tasks).toEqual([]);
    expect(history.canUndo).toBe(false);
  });

  it('carries an unfinished past task over at once and can still redo', () => {
    add(task('a', { date: '2026-12-01', done: true }));
    patch('a', { done: false });
    engine.rollover();
    history.undo(); // ticked again: back on its own day
    expect(get('a')).toMatchObject({ done: true, date: '2026-12-01', carriedOver: false });
    const outcome = history.redo();
    expect(get('a')).toMatchObject({ done: false, date: TODAY, carriedOver: true });
    expect(outcome).toMatchObject({ message: expect.stringMatching(/carried over/), at: { date: TODAY, highlight: 'a' } });
    history.undo();
    expect(get('a')).toMatchObject({ done: true, date: '2026-12-01' });
  });

  it('import clears both stacks, a rejected import does not', () => {
    add(task('a'));
    add(task('b'));
    history.undo();
    expect(history.importText('nope')).toMatch(/Not a valid/);
    expect([history.canUndo, history.canRedo]).toEqual([true, true]);
    history.importText(serialize({ ...emptyPlanner(), updatedAt: clock + 100 }));
    expect([history.canUndo, history.canRedo]).toEqual([false, false]);
  });
});

describe('undo after a newer file was adopted', () => {
  it('changes only the affected task and keeps the other device’s data', async () => {
    add(task('a'));
    patch('a', { done: true });
    await adopt((p) => ({ ...patchTask(addTask(p, task('theirs'), '2026-12-11T10:00:00.000Z'), 'a', { title: 'their title' }, '2026-12-11T10:00:00.000Z'), notes: { [TODAY]: 'their note' } }));
    history.undo();
    await idle();
    expect(get('a')).toMatchObject({ done: false, title: 'their title' });
    expect(get('theirs')).toBeDefined();
    expect(planner().notes[TODAY]).toBe('their note');
    expect(JSON.parse(file.content)).toEqual(planner());
  });

  it('does not resurrect a task the other device deleted', async () => {
    add(task('a'));
    patch('a', { title: 'mine' });
    await adopt((p) => deleteTask(p, 'a'));
    expect(history.undo()?.message).toMatch(/Could not undo/);
    expect(planner().tasks).toEqual([]);
    expect(history.canRedo).toBe(false);
  });

  it('does not clobber a field or note the other device changed', async () => {
    add(task('a'));
    patch('a', { title: 'mine' });
    note('mine', 's');
    await adopt((p) => setNote(patchTask(p, 'a', { title: 'theirs' }, '2026-12-11T10:00:00.000Z'), TODAY, 'theirs'));
    history.undo();
    history.undo();
    history.undo(); // undoing the add would delete their edit
    expect(get('a')?.title).toBe('theirs');
    expect(planner().notes[TODAY]).toBe('theirs');
  });

  it('stays safe when replayed on a file that arrives before the undo was written', async () => {
    add(task('a'));
    patch('a', { done: true });
    await idle();
    clock += 1000;
    file.content = serialize({ ...planner(), updatedAt: clock, tasks: [...planner().tasks, task('theirs')] });
    history.undo(); // queued; the sync reads the newer file first, then replays
    await idle();
    expect(get('a')?.done).toBe(false);
    expect(get('theirs')).toBeDefined();
    expect(JSON.parse(file.content)).toEqual(planner());
  });
});

describe('moving to a past day', () => {
  const move = (id: string, date: string) => history.edit((p) => moveTask(p, id, date, TODAY, '2026-12-11T10:00:00.000Z'));

  it('stays there through rollover, and undo/redo restore the pin', () => {
    add(task('a'));
    move('a', '2026-12-10');
    engine.rollover();
    expect(get('a')).toMatchObject({ date: '2026-12-10', pinned: true });

    expect(history.undo()?.at).toEqual({ view: 'day', date: TODAY, highlight: 'a' });
    expect(get('a')?.pinned).toBeUndefined();
    expect(history.redo()?.at).toEqual({ view: 'day', date: '2026-12-10', highlight: 'a' });
    expect(get('a')).toMatchObject({ date: '2026-12-10', pinned: true });
  });

  it('unpins on a move to today or later, and undo pins it again', () => {
    add(task('a'));
    move('a', '2026-12-10');
    move('a', TODAY);
    expect(get('a')?.pinned).toBeUndefined();
    history.undo();
    engine.rollover();
    expect(get('a')).toMatchObject({ date: '2026-12-10', pinned: true });
  });

  it('survives the file round trip', async () => {
    add(task('a'));
    move('a', '2026-12-01');
    await adopt((p) => p);
    expect(get('a')).toMatchObject({ date: '2026-12-01', pinned: true });
  });
});

it('delete all clears history, but not when it is refused', async () => {
  add(task('a'));
  add(task('b'));
  history.undo();
  await idle();
  const good = file.content;
  file.content = 'garbage';
  expect(await history.deleteAll()).toMatch(/Nothing was deleted/);
  expect([history.canUndo, history.canRedo]).toEqual([true, true]);
  file.content = good;
  expect(await history.deleteAll()).toBeNull();
  expect([history.canUndo, history.canRedo]).toEqual([false, false]);
});

it('a move to any date is one undoable step that navigates back and forth', () => {
  add(task('a'));
  history.edit((p) => moveTask(p, 'a', '2027-01-11', TODAY, '2026-12-11T10:00:00.000Z'));
  expect(get('a')?.date).toBe('2027-01-11');
  expect(history.undo()).toMatchObject({ message: expect.stringMatching(/Undid moving/), at: { view: 'day', date: TODAY, highlight: 'a' } });
  expect(history.redo()?.at).toEqual({ view: 'day', date: '2027-01-11', highlight: 'a' });
});

describe('log and undo', () => {
  it('undo restores the fields and is itself logged; undo does not restore the old log', () => {
    add(task('a'));
    patch('a', { title: 'new' });
    history.undo();
    const t = engine.getState().planner.tasks[0];
    expect(t.title).toBe('a');
    expect(t.log!.map((e) => e.action)).toEqual(['created', 'text edited', 'text edited']);
  });
});

describe('trimming logs', () => {
  const entries = [1, 2, 3].map((n) => ({ at: `2026-12-11T10:0${n}:00.000Z`, action: `a${n}` }));
  const long = (id: string) => task(id, { log: entries });

  it('trimLogs keeps the last entry of each task, touches nothing else, returns the same object if nothing to trim', () => {
    const p: Planner = { ...emptyPlanner(), tasks: [long('a'), task('b', { log: [entries[0]] }), task('c')], notes: { x: 'n' } };
    const out = trimLogs(p);
    expect(out.tasks[0]).toEqual({ ...long('a'), log: [entries[2]] });
    expect(out.tasks[1]).toBe(p.tasks[1]);
    expect(out.tasks[2]).toBe(p.tasks[2]);
    expect(out.notes).toBe(p.notes);
    expect(trimLogs(out)).toBe(out);
  });

  it('trimTaskLog trims only that task; same object for short logs or unknown ids', () => {
    const p: Planner = { ...emptyPlanner(), tasks: [long('a'), long('b')] };
    const out = trimTaskLog(p, 'a');
    expect(out.tasks[0].log).toEqual([entries[2]]);
    expect(out.tasks[1]).toBe(p.tasks[1]);
    expect(trimTaskLog(out, 'a')).toBe(out);
    expect(trimTaskLog(p, 'nope')).toBe(p);
  });

  it('is written to the linked file, but is not an undo step', async () => {
    history.edit((p) => ({ ...p, tasks: [long('a')] }));
    await idle();
    const undoable = history.canUndo;
    history.edit(trimLogs);
    await idle();
    expect(JSON.parse(file.content).tasks[0].log).toEqual([entries[2]]);
    expect(history.canUndo).toBe(undoable); // the setup edit above counts; trimming adds nothing
    history.edit(trimLogs); // nothing left to trim
    expect(history.canUndo).toBe(undoable);
  });
});
