import { describe, expect, it } from 'vitest';
import { nearestActiveMonth, addTask, patchTask, decideLink, decideSync, emptyPlanner, moveTask, parsePlanner, rollover, sameData, countTasks, serialize, tasksForDay, validatePlanner, type Planner, type Task } from './planner';

const task = (over: Partial<Task> = {}): Task => ({
  id: over.id ?? Math.random().toString(36),
  title: 'x',
  date: '2026-12-11',
  time: null,
  done: false,
  carriedOver: false,
  createdAt: 1,
  ...over,
});
const planner = (updatedAt: number, tasks: Task[] = [], notes = {}): Planner => ({ version: 1, updatedAt, tasks, notes });

describe('validatePlanner', () => {
  it('accepts a valid planner and drops unknown keys', () => {
    const r = validatePlanner({ ...planner(5, [{ ...task({ id: 'a' }), extra: 1 } as Task]), junk: true });
    expect(r).toEqual({ ok: true, planner: planner(5, [task({ id: 'a' })]) });
  });
  it.each([
    ['not an object', []],
    ['wrong version', { ...planner(1), version: 2 }],
    ['bad updatedAt', { ...planner(1), updatedAt: '1' }],
    ['bad date', planner(1, [task({ date: '2026-13-01' })])],
    ['bad time', planner(1, [task({ time: '25:00' })])],
    ['missing done', planner(1, [{ ...task(), done: undefined } as unknown as Task])],
    ['duplicate ids', planner(1, [task({ id: 'a' }), task({ id: 'a' })])],
    ['bad note key', planner(1, [], { tomorrow: 'x' })],
    ['bad note value', planner(1, [], { '2026-12-11': 3 })],
  ])('rejects %s', (_, data) => {
    expect(validatePlanner(data).ok).toBe(false);
  });
  it('rejects unparseable JSON', () => {
    expect(parsePlanner('{oops').ok).toBe(false);
  });
});

describe('past-date creation', () => {
  it('addTask pins an unfinished task created on a past day; rollover leaves it', () => {
    const p = addTask(planner(1, []), task({ id: 'x', date: '2026-12-01' }), '2026-12-11T00:00:00Z', '2026-12-11');
    expect(p.tasks[0]).toMatchObject({ pinned: true, carriedOver: false });
    expect(rollover(p, '2026-12-11')).toBe(p);
  });
  it('a today task is not pinned and still rolls over once its day passes', () => {
    const p = addTask(planner(1, []), task({ id: 'x', date: '2026-12-11' }), '2026-12-11T00:00:00Z', '2026-12-11');
    expect(p.tasks[0].pinned).toBeUndefined();
    expect(rollover(p, '2026-12-12').tasks[0]).toMatchObject({ date: '2026-12-12', carriedOver: true });
  });
});

describe('rollover', () => {
  it('moves only incomplete past tasks, keeping ids', () => {
    const p = planner(1, [
      task({ id: 'old', date: '2026-12-09' }),
      task({ id: 'done', date: '2026-12-09', done: true }),
      task({ id: 'future', date: '2026-12-12' }),
    ]);
    const r = rollover(p, '2026-12-11');
    expect(r.tasks.map((t) => [t.id, t.date, t.carriedOver])).toEqual([
      ['old', '2026-12-11', true],
      ['done', '2026-12-09', false],
      ['future', '2026-12-12', false],
    ]);
  });
  it('returns the same object when nothing moves (no spurious change)', () => {
    const p = planner(1, [task()]);
    expect(rollover(p, '2026-12-11')).toBe(p);
  });
});

it('sorts untimed by creation, timed chronologically', () => {
  const p = planner(1, [
    task({ id: 'b', createdAt: 2 }),
    task({ id: 't2', time: '14:00' }),
    task({ id: 'a', createdAt: 1 }),
    task({ id: 't1', time: '09:30' }),
  ]);
  const { untimed, timed } = tasksForDay(p, '2026-12-11');
  expect(untimed.map((t) => t.id)).toEqual(['a', 'b']);
  expect(timed.map((t) => t.id)).toEqual(['t1', 't2']);
});

it('countTasks counts timed and untimed tasks of a date, done or not', () => {
  const p = planner(1, [
    task({ id: 'a' }),
    task({ id: 'b', done: true }),
    task({ id: 't', time: '09:00', done: true }),
    task({ id: 'o', date: '2026-12-12', time: '10:00' }),
  ]);
  expect(countTasks(p, '2026-12-11')).toEqual({ timed: 1, untimed: 2 });
  expect(countTasks(p, '2026-12-13')).toEqual({ timed: 0, untimed: 0 });
});

describe('newest wins', () => {
  const local = planner(100, [task({ id: 'l' })]);
  it('writes into an empty file', () => expect(decideSync(local, '  ').kind).toBe('write'));
  it('adopts a newer file', () => {
    const d = decideSync(local, serialize(planner(200)));
    expect(d.kind === 'adopt' && d.planner.updatedAt).toBe(200);
  });
  it('writes over an older file', () => expect(decideSync(local, serialize(planner(50))).kind).toBe('write'));
  it('does nothing when equal', () => expect(decideSync(local, serialize(planner(100))).kind).toBe('same'));
  it('never writes over a corrupt file', () => {
    expect(decideSync(local, '{"version":1').kind).toBe('corrupt');
    expect(decideSync(local, '{"version":1,"updatedAt":1,"tasks":"no","notes":{}}').kind).toBe('corrupt');
  });
});

describe('decideLink', () => {
  const fileData = serialize(planner(50, [task({ id: 'f' })]));
  it('loads an existing non-empty file even if the empty local planner is newer', () => {
    expect(decideLink({ ...emptyPlanner(), updatedAt: 999 }, fileData).kind).toBe('adopt');
  });
  it('asks when local non-empty data is newer than a non-empty file', () => {
    expect(decideLink(planner(100, [task()]), fileData).kind).toBe('ask');
  });
  it('writes into a new empty file', () => expect(decideLink(planner(100, [task()]), '').kind).toBe('write'));
  it('refuses a corrupt file', () => expect(decideLink(emptyPlanner(), 'nope').kind).toBe('corrupt'));
});

describe('pinned tasks', () => {
  it('are left alone by rollover', () => {
    const p = planner(1, [task({ date: '2026-12-01', pinned: true })]);
    expect(rollover(p, '2026-12-11')).toBe(p);
  });
  it('is optional in files, kept when true and rejected when not a boolean', () => {
    const old = validatePlanner(planner(1, [task({ id: 'a' })]));
    expect(old.ok && 'pinned' in old.planner.tasks[0]).toBe(false);
    const kept = parsePlanner(serialize(planner(1, [task({ pinned: true })])));
    expect(kept.ok && kept.planner.tasks[0].pinned).toBe(true);
    expect(validatePlanner(planner(1, [task({ pinned: 'yes' as unknown as boolean })])).ok).toBe(false);
  });
});

describe('moveTask to any date', () => {
  it('pins an unfinished task moved into the past, not a finished one; a later move unpins', () => {
    const p = planner(1, [task({ id: 'open' }), task({ id: 'done', done: true })]);
    const past = moveTask(moveTask(p, 'open', '2026-11-01', '2026-12-11', '2026-12-11T10:00:00.000Z'), 'done', '2026-11-01', '2026-12-11', '2026-12-11T10:00:00.000Z');
    expect(past.tasks.map((t) => [t.id, t.date, t.pinned])).toEqual([
      ['open', '2026-11-01', true],
      ['done', '2026-11-01', undefined],
    ]);
    const later = moveTask(past, 'open', '2027-01-11', '2026-12-11', '2026-12-11T10:00:00.000Z');
    expect(later.tasks[0]).toMatchObject({ date: '2027-01-11', carriedOver: false });
    expect(later.tasks[0].pinned).toBeUndefined();
  });
});

it('sameData ignores updatedAt and key order', () => {
  const t = task({ id: 'a' });
  const reordered = Object.fromEntries(Object.entries(t).reverse()) as unknown as Task;
  expect(sameData(planner(1, [t]), planner(2, [reordered]))).toBe(true);
  expect(sameData(planner(1, [t]), planner(1, [{ ...t, title: 'y' }]))).toBe(false);
});

describe('task log', () => {
  const T1 = '2026-12-11T10:00:00.000Z';
  const T2 = '2026-12-11T11:00:00.000Z';
  const logOf = (p: Planner) => p.tasks[0].log;

  it('records create, edit, time, done, move with the given timestamps', () => {
    let p = addTask(planner(1), task({ id: 'a', title: 'x' }), T1);
    p = patchTask(p, 'a', { title: 'y' }, T2);
    p = patchTask(p, 'a', { time: '09:00' }, T2);
    p = patchTask(p, 'a', { done: true }, T2);
    p = patchTask(p, 'a', { done: false }, T2);
    p = moveTask(p, 'a', '2026-12-12', '2026-12-11', T2);
    expect(logOf(p)).toEqual([
      { at: T1, action: 'created' },
      { at: T2, action: 'text edited', from: 'x', to: 'y' },
      { at: T2, action: 'time changed', from: null, to: '09:00' },
      { at: T2, action: 'marked done' },
      { at: T2, action: 'marked not done' },
      { at: T2, action: 'moved', from: '2026-12-11', to: '2026-12-12' },
    ]);
  });
  it('folds consecutive time changes into one entry', () => {
    let p = addTask(planner(1), task({ id: 'a' }), T1);
    for (const time of ['09:00', '09:05', '09:10']) p = patchTask(p, 'a', { time }, T2);
    expect(logOf(p)!.slice(1)).toEqual([{ at: T2, action: 'time changed', from: null, to: '09:10' }]);
  });
  it('rollover logs the carry-over', () => {
    const p = rollover(planner(1, [task({ id: 'a', date: '2026-12-01' })]), '2026-12-11', T2);
    expect(logOf(p)).toEqual([{ at: T2, action: 'carried over', from: '2026-12-01', to: '2026-12-11' }]);
    expect(p.updatedAt).toBe(1);
  });
  it('is optional in files, kept when present, rejected when malformed; sameData ignores it', () => {
    const old = validatePlanner(planner(1, [task({ id: 'a' })]));
    expect(old.ok && 'log' in old.planner.tasks[0]).toBe(false);
    const withLog = planner(1, [task({ id: 'a', log: [{ at: T1, action: 'created' }] })]);
    const r = parsePlanner(serialize(withLog));
    expect(r.ok && r.planner.tasks[0].log).toEqual([{ at: T1, action: 'created' }]);
    expect(validatePlanner(planner(1, [task({ log: [{ at: 1 }] as never })])).ok).toBe(false);
    expect(sameData(withLog, planner(1, [task({ id: 'a' })]))).toBe(true);
  });
});

describe('nearestActiveMonth', () => {
  const p = planner(1, [
    task({ id: 'a', date: '2025-11-30' }),
    task({ id: 'b', date: '2026-04-02' }),
    task({ id: 'c', date: '2026-04-20' }),
    task({ id: 'd', date: '2027-02-01' }),
  ]);
  it('skips empty months in both directions, across years', () => {
    expect(nearestActiveMonth(p, '2026-10-15', -1)).toEqual({ month: '2026-04', tasks: 2, notes: 0 });
    expect(nearestActiveMonth(p, '2026-10-15', 1)).toEqual({ month: '2027-02', tasks: 1, notes: 0 });
    expect(nearestActiveMonth(p, '2026-04-01', -1)).toEqual({ month: '2025-11', tasks: 1, notes: 0 });
  });
  it('excludes the current month and returns null when none', () => {
    expect(nearestActiveMonth(p, '2027-02-10', 1)).toBeNull();
    expect(nearestActiveMonth(p, '2025-11-01', -1)).toBeNull();
    expect(nearestActiveMonth(emptyPlanner(), '2026-12-01', 1)).toBeNull();
  });
  it('counts notes: notes-only, tasks-only and both; blank notes do not count', () => {
    const q = { ...planner(1, [task({ id: 'a', date: '2026-05-02' }), task({ id: 'b', date: '2026-06-02' })]), notes: { '2026-03-01': 'x', '2026-04-01': '  \n', '2026-06-09': 'y', '2026-06-10': 'z' } };
    expect(nearestActiveMonth(q, '2026-02-01', 1)).toEqual({ month: '2026-03', tasks: 0, notes: 1 });
    expect(nearestActiveMonth(q, '2026-03-01', 1)).toEqual({ month: '2026-05', tasks: 1, notes: 0 }); // April is blank only
    expect(nearestActiveMonth(q, '2026-12-01', -1)).toEqual({ month: '2026-06', tasks: 1, notes: 2 });
  });
  it('ignores months outside the bound', () => {
    const within = { first: '2026-05-01', last: '2027-01-31' };
    expect(nearestActiveMonth(p, '2026-10-15', -1, within)).toBeNull();
    expect(nearestActiveMonth(p, '2026-10-15', 1, within)).toBeNull();
  });
});
