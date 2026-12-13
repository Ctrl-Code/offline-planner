import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addTask, emptyPlanner, parsePlanner, serialize, setNote, type Planner, type Task } from './planner';
import { SyncEngine, type FileLinks, type SyncFile } from './sync';

const task = (id: string): Task => ({
  id,
  title: id,
  date: '2026-12-11',
  time: null,
  done: false,
  carriedOver: false,
  createdAt: 1,
});
const planner = (updatedAt: number, ids: string[]): Planner => ({ ...emptyPlanner(), updatedAt, tasks: ids.map(task) });
const read = (text: string) => {
  const r = parsePlanner(text);
  if (!r.ok) throw new Error(r.error);
  return r.planner;
};
const ids = (text: string) => read(text).tasks.map((t) => t.id);

let clock: number;
let backups: string[];
let failBackup: boolean;
let file: SyncFile & { content: string };

beforeEach(() => {
  clock = 1000;
  backups = [];
  failBackup = false;
  file = {
    name: 'planner.json',
    content: '',
    read: async () => file.content,
    write: async (t) => void (file.content = t),
    requestPermission: async () => true,
  };
});

async function setup({ linked = true, granted = true } = {}) {
  const links: FileLinks = {
    restore: async () => (linked ? { file, granted } : null),
    remember: async () => {},
    forget: async () => {},
  };
  const engine = new SyncEngine({
    local: {
      load: async () => null,
      save: async () => {},
      backup: async (t) => {
        if (failBackup) throw new Error('quota');
        backups.push(t);
      },
      listBackups: async () => [],
      deleteBackup: async () => {},
    },
    links,
    today: () => '2026-12-11',
    now: () => ++clock,
    confirm: () => true,
  });
  await engine.start();
  return engine;
}
const idle = (e: SyncEngine) => vi.waitFor(() => expect(e.busy).toBe(false));
const add = (e: SyncEngine, id: string) => e.update((p) => addTask(p, task(id), '2026-12-11T10:00:00.000Z'));
const tasks = (e: SyncEngine) => e.getState().planner.tasks.map((t) => t.id);

describe('delete all', () => {
  it('backs up, then empties this device and the file', async () => {
    const engine = await setup();
    add(engine, 'a');
    engine.update((p) => setNote(p, '2026-12-11', 'n'));
    expect(await engine.deleteAll()).toBeNull();
    expect(backups).toHaveLength(1);
    expect(read(backups[0])).toMatchObject({ notes: { '2026-12-11': 'n' }, tasks: [{ id: 'a' }] });
    expect(read(file.content)).toMatchObject({ tasks: [], notes: {} });
    expect(read(file.content)).toEqual(engine.getState().planner);
  });

  it('keeps one backup when only the key order differs from the file', async () => {
    const engine = await setup();
    const { id, ...rest } = task('a');
    engine.update((p) => addTask(p, { ...rest, id }, '2026-12-11T10:00:00.000Z'));
    await engine.deleteAll();
    expect(backups).toHaveLength(1);
  });

  it('works without a linked file and keeps no backup of nothing', async () => {
    const engine = await setup({ linked: false });
    expect(await engine.deleteAll()).toBeNull();
    expect(backups).toEqual([]);
    add(engine, 'a');
    await engine.deleteAll();
    expect(ids(backups[0])).toEqual(['a']);
    expect(tasks(engine)).toEqual([]);
  });

  it('backs up newer data that arrived in the file', async () => {
    const engine = await setup();
    add(engine, 'mine');
    await idle(engine);
    file.content = serialize(planner(clock + 100, ['mine', 'theirs']));
    await engine.deleteAll();
    expect(ids(backups[0])).toEqual(['mine', 'theirs']);
    expect(read(file.content).updatedAt).toBeGreaterThan(clock - 1);
    expect(ids(file.content)).toEqual([]);
  });

  it('backs up a differing file even if it is stamped older', async () => {
    const engine = await setup();
    add(engine, 'mine');
    await idle(engine);
    file.content = serialize(planner(5, ['slow-clock']));
    await engine.deleteAll();
    expect(backups.map(ids).sort()).toEqual([['mine'], ['slow-clock']]);
  });

  it.each([
    ['the backup fails', () => (failBackup = true)],
    ['the file is corrupt', () => (file.content = '{"half":')],
    ['the file cannot be read', () => (file.read = async () => Promise.reject(new Error('gone')))],
    ['the file cannot be written', () => (file.write = async () => Promise.reject(new Error('disk full')))],
  ])('deletes nothing when %s', async (_, breakIt) => {
    const engine = await setup();
    add(engine, 'a');
    await idle(engine);
    breakIt();
    const before = file.content;
    expect(await engine.deleteAll()).toMatch(/Nothing was deleted/);
    expect(tasks(engine)).toEqual(['a']);
    expect(file.content).toBe(before);
    expect(engine.canEdit).toBe(true);
  });

  it('is refused while the file needs reconnecting', async () => {
    file.content = serialize(planner(50, ['f']));
    const engine = await setup({ granted: false });
    expect(await engine.deleteAll()).toMatch(/Nothing was deleted/);
    expect(ids(file.content)).toEqual(['f']);
  });

  it('is never replayed over a newer file, and ignores edits while it runs', async () => {
    const engine = await setup();
    add(engine, 'a');
    await idle(engine);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    file.read = () => gate.then(() => file.content);
    const done = engine.deleteAll();
    await vi.waitFor(() => expect(engine.canEdit).toBe(false));
    add(engine, 'during');
    release();
    await done;
    expect(tasks(engine)).toEqual([]);
    file.content = serialize(planner(clock + 100, ['later']));
    engine.sync();
    await idle(engine);
    expect(tasks(engine)).toEqual(['later']);
    expect(ids(file.content)).toEqual(['later']);
  });
});
