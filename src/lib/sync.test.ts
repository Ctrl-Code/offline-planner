import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addTask, emptyPlanner, parsePlanner, serialize, type Planner, type Task } from './planner';
import { parseRecord, SyncEngine, type EngineDeps, type FileLinks, type SyncFile } from './sync';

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
const planner = (updatedAt: number, tasks: Task[] = []): Planner => ({ ...emptyPlanner(), updatedAt, tasks });

/** A file whose reads/writes can be held open to simulate slow I/O. */
class FakeFile implements SyncFile {
  name = 'planner.json';
  active = 0;
  maxActive = 0;
  log: string[] = [];
  hold: Promise<void> | null = null;
  constructor(public content = '') {}
  private async op<T>(kind: string, fn: () => T): Promise<T> {
    this.active++;
    this.maxActive = Math.max(this.maxActive, this.active);
    this.log.push(`${kind}:start`);
    await (this.hold ?? Promise.resolve());
    await new Promise((r) => setTimeout(r, 1));
    this.log.push(`${kind}:end`);
    this.active--;
    return fn();
  }
  read = () => this.op('read', () => this.content);
  write = (text: string) => this.op('write', () => void (this.content = text));
  requestPermission = vi.fn(async () => true);
  get data() {
    const r = parsePlanner(this.content);
    if (!r.ok) throw new Error(r.error);
    return r.planner;
  }
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

let clock = 1000;
let localText: string | null = null; // what LocalStore holds: a JSON record
let backups: string[] = [];
const localPlanner = () => {
  const r = parsePlanner(parseRecord(localText!).text);
  if (!r.ok) throw new Error(r.error);
  return r.planner;
};
/** What an earlier session left on this device. */
const saved = (p: Planner, seen: string | null = null, dirty = false) => JSON.stringify({ text: serialize(p), seen, dirty });

function makeEngine(opts: { file?: FakeFile; granted?: boolean; confirm?: boolean } = {}) {
  const links: FileLinks = {
    restore: async () => (opts.file ? { file: opts.file, granted: opts.granted ?? true } : null),
    remember: async () => {},
    forget: async () => {},
  };
  const deps: EngineDeps = {
    local: {
      load: async () => localText,
      save: async (t) => void (localText = t),
      backup: async (t) => void backups.push(t),
      listBackups: async () => [],
      deleteBackup: async () => {},
    },
    links,
    today: () => TODAY,
    now: () => ++clock,
    confirm: vi.fn(() => opts.confirm ?? true),
  };
  return { engine: new SyncEngine(deps), deps };
}
const idle = (e: SyncEngine) => vi.waitFor(() => expect(e.busy).toBe(false));
const add = (e: SyncEngine, id: string) => e.update((p) => addTask(p, task(id), '2026-12-11T10:00:00.000Z'));

beforeEach(() => {
  clock = 1000;
  localText = null;
  backups = [];
});

describe('startup', () => {
  it('ignores edits until storage has loaded', async () => {
    localText = saved(planner(500, [task('saved')]));
    const { engine } = makeEngine();
    const started = engine.start();
    add(engine, 'early');
    await started;
    expect(engine.getState().planner.tasks.map((t) => t.id)).toEqual(['saved']);
  });

  it('rolls over after reading the linked file, on the file data, without stamping or writing', async () => {
    localText = saved(planner(100, [task('local-old', { date: '2026-12-01' })]));
    const fileText = serialize(planner(5000, [task('file-old', { date: '2026-12-10' })]));
    const file = new FakeFile(fileText);
    const { engine } = makeEngine({ file });
    await engine.start();
    await idle(engine);
    const { planner: p } = engine.getState();
    expect(p.tasks.map((t) => [t.id, t.date, t.carriedOver])).toEqual([['file-old', TODAY, true]]);
    expect(p.updatedAt).toBe(5000);
    expect(file.content).toBe(fileText);
    expect(file.log).not.toContain('write:start');
  });

  it('a stale device opening on a new day does not overwrite a newer file', async () => {
    // Same history as the file, nothing unsynced; the file then changed elsewhere.
    const mine = serialize(planner(100, [task('a', { date: '2026-12-01' })]));
    localText = saved(planner(100, [task('a', { date: '2026-12-01' })]), mine);
    const file = new FakeFile(serialize(planner(90, [task('a', { date: '2026-12-01', title: 'renamed elsewhere' })])));
    const { engine } = makeEngine({ file });
    await engine.start();
    await idle(engine);
    expect(engine.getState().planner.tasks[0]).toMatchObject({ title: 'renamed elsewhere', date: TODAY });
    expect(file.data.tasks[0]).toMatchObject({ title: 'renamed elsewhere', date: '2026-12-01' });
    expect(file.log).not.toContain('write:start');
  });

  it('awaiting reconnect: rollover only locally, no edits, then syncs after permission', async () => {
    localText = saved(planner(100, [task('old', { date: '2026-12-01' })]));
    const file = new FakeFile(serialize(planner(5000, [task('newer', { date: '2026-12-10' })])));
    const { engine } = makeEngine({ file, granted: false });
    await engine.start();
    expect(engine.getState().sync.kind).toBe('reconnect');
    expect(engine.canEdit).toBe(false);
    add(engine, 'blocked');
    expect(engine.getState().planner).toMatchObject({ updatedAt: 100, tasks: [{ id: 'old', date: TODAY }] });
    await engine.reconnect();
    await idle(engine);
    expect(engine.getState().planner.tasks.map((t) => [t.id, t.date])).toEqual([['newer', TODAY]]);
  });

  it('keeps a backup and starts empty when local data is corrupt', async () => {
    localText = '{broken';
    const { engine, deps } = makeEngine();
    const backup = vi.spyOn(deps.local, 'backup');
    await engine.start();
    expect(backup).toHaveBeenCalledWith('{broken');
    expect(engine.getState().localError).toMatch(/backup/);
  });
});

describe('file sync races', () => {
  it('serializes file I/O under rapid edits and ends with the latest data', async () => {
    const file = new FakeFile();
    const { engine } = makeEngine({ file });
    await engine.start();
    for (let i = 0; i < 20; i++) add(engine, `t${i}`);
    await idle(engine);
    expect(file.maxActive).toBe(1);
    expect(file.data).toEqual(engine.getState().planner);
    expect(file.log.filter((l) => l === 'write:start').length).toBeLessThan(20); // coalesced
  });

  it('keeps an edit made while a read is in flight', async () => {
    const file = new FakeFile(serialize(planner(10)));
    const { engine } = makeEngine({ file });
    await engine.start();
    await idle(engine);
    const gate = deferred();
    file.hold = gate.promise;
    engine.sync(); // e.g. window focus: read starts and blocks
    await vi.waitFor(() => expect(file.active).toBe(1));
    add(engine, 'during-read');
    file.hold = null;
    gate.resolve();
    await idle(engine);
    expect(engine.getState().planner.tasks.map((t) => t.id)).toEqual(['during-read']);
    expect(file.data.tasks.map((t) => t.id)).toEqual(['during-read']);
  });

  it('a focus re-read waits for a pending write', async () => {
    const file = new FakeFile();
    const { engine } = makeEngine({ file });
    await engine.start();
    await idle(engine);
    file.log = [];
    add(engine, 'a');
    engine.sync(); // coalesced with the pending pass
    await vi.waitFor(() => expect(file.log).toContain('write:start'));
    engine.sync(); // focus during the write
    await idle(engine);
    expect(file.maxActive).toBe(1);
    expect(file.log).toEqual(['read:start', 'read:end', 'write:start', 'write:end', 'read:start', 'read:end']);
  });

  it('adopts a newer file written by another device', async () => {
    const file = new FakeFile();
    const { engine } = makeEngine({ file });
    await engine.start();
    add(engine, 'mine');
    await idle(engine);
    file.content = serialize(planner(clock + 10_000, [task('theirs')]));
    engine.sync();
    await idle(engine);
    expect(engine.getState().planner.tasks.map((t) => t.id)).toEqual(['theirs']);
    expect(localPlanner().tasks[0].id).toBe('theirs');
  });

  it('never overwrites a corrupt file, even after edits', async () => {
    const file = new FakeFile('{"half":');
    const { engine } = makeEngine({ file });
    await engine.start();
    add(engine, 'x');
    await idle(engine);
    expect(file.content).toBe('{"half":');
    expect(file.log).not.toContain('write:start');
    expect(engine.getState().sync.kind).toBe('error');
    expect(engine.getState().planner.tasks).toHaveLength(1); // still saved locally
  });

  it('reports a failed write and keeps local data', async () => {
    const file = new FakeFile();
    file.write = async () => {
      throw new Error('disk full');
    };
    const { engine } = makeEngine({ file });
    await engine.start();
    add(engine, 'x');
    await idle(engine);
    expect(engine.getState().sync).toMatchObject({ kind: 'error', message: expect.stringMatching(/disk full/) });
    expect(localPlanner().tasks).toHaveLength(1);
    expect(parseRecord(localText!).dirty).toBe(true);
  });
});

describe('unread newer file', () => {
  const setup = async () => {
    const file = new FakeFile();
    const { engine } = makeEngine({ file });
    await engine.start();
    add(engine, 'mine');
    await idle(engine);
    file.content = serialize(planner(clock + 10, [task('mine'), task('theirs')])); // Syncthing delivers
    clock += 100; // local edit is stamped later than the file
    return { engine, file };
  };
  const ids = (p: Planner) => p.tasks.map((t) => t.id);

  it('keeps both the file data and an edit made before it was read', async () => {
    const { engine, file } = await setup();
    add(engine, 'late');
    await idle(engine);
    expect(ids(engine.getState().planner)).toEqual(['mine', 'theirs', 'late']);
    expect(ids(file.data)).toEqual(['mine', 'theirs', 'late']);
  });

  it('keeps both when the edit happens while the read is in flight', async () => {
    const { engine, file } = await setup();
    const gate = deferred();
    file.hold = gate.promise;
    engine.sync();
    await vi.waitFor(() => expect(file.active).toBe(1));
    add(engine, 'during-read');
    file.hold = null;
    gate.resolve();
    await idle(engine);
    expect(ids(file.data)).toEqual(['mine', 'theirs', 'during-read']);
  });
});

describe('storage failure', () => {
  it('blocks edits when saved data cannot be read', async () => {
    const { engine, deps } = makeEngine();
    deps.local.load = async () => {
      throw new Error('blocked');
    };
    await engine.start();
    expect(engine.canEdit).toBe(false);
    expect(engine.getState().localError).toMatch(/blocked/);
  });
});

describe('link and import', () => {
  it('linking an existing file loads it instead of overwriting it', async () => {
    const original = serialize(planner(50, [task('f')]));
    const file = new FakeFile(original);
    const { engine } = makeEngine();
    await engine.start();
    expect(await engine.link(file)).toBeNull();
    await idle(engine);
    expect(engine.getState().planner.tasks.map((t) => t.id)).toEqual(['f']);
    expect(file.content).toBe(original);
  });

  it('asks before overwriting a file with newer local data; cancel loads the file', async () => {
    const original = serialize(planner(50, [task('f')]));
    const file = new FakeFile(original);
    const { engine, deps } = makeEngine({ confirm: false });
    await engine.start();
    add(engine, 'mine');
    await engine.link(file);
    await idle(engine);
    expect(deps.confirm).toHaveBeenCalled();
    expect(engine.getState().planner.tasks.map((t) => t.id)).toEqual(['f']);
    expect(file.content).toBe(original);
  });

  it('refuses to link a corrupt file and leaves it untouched', async () => {
    const file = new FakeFile('garbage');
    const { engine } = makeEngine();
    await engine.start();
    expect(await engine.link(file)).toMatch(/not a valid planner/);
    expect(file.content).toBe('garbage');
    expect(engine.getState().sync.kind).toBe('none');
  });

  it('import validates JSON and warns before replacing newer data with older', async () => {
    const { engine, deps } = makeEngine({ confirm: false });
    await engine.start();
    add(engine, 'current');
    expect(engine.importText('{"version":1}')).toMatch(/Not a valid/);
    expect(engine.importText(serialize(planner(1, [task('old')])))).toBeNull();
    expect(deps.confirm).toHaveBeenCalledOnce();
    expect(engine.getState().planner.tasks.map((t) => t.id)).toEqual(['current']);
  });
});

describe('change detection by content', () => {
  const ids = (p: Planner) => p.tasks.map((t) => t.id);
  const synced = async () => {
    const file = new FakeFile();
    const { engine, deps } = makeEngine({ file });
    await engine.start();
    add(engine, 'mine');
    await idle(engine);
    return { engine, deps, file };
  };

  it('notices a file from a slow clock (stamped older) and loads it instead of overwriting it', async () => {
    const { engine, file } = await synced();
    file.content = serialize(planner(5, [task('mine'), task('slow')]));
    engine.sync();
    await idle(engine);
    expect(ids(engine.getState().planner)).toEqual(['mine', 'slow']);
    expect(ids(file.data)).toEqual(['mine', 'slow']);
  });

  it('replays an unwritten edit onto a slow-clock file', async () => {
    const { engine, file } = await synced();
    file.content = serialize(planner(5, [task('mine'), task('slow')]));
    add(engine, 'late');
    await idle(engine);
    expect(ids(file.data)).toEqual(['mine', 'slow', 'late']);
    expect(file.data.updatedAt).toBeGreaterThan(5);
  });

  it('remembers what it saw across a reload', async () => {
    const { file } = await synced();
    file.content = serialize(planner(5, [task('slow')])); // changes while this device is closed
    const { engine } = makeEngine({ file });
    await engine.start();
    await idle(engine);
    expect(ids(engine.getState().planner)).toEqual(['slow']);
    expect(ids(file.data)).toEqual(['slow']);
  });

  it('after a reload, unsynced edits that meet a changed file are backed up, then the file is loaded', async () => {
    const { file } = await synced();
    const seen = file.content;
    localText = saved(planner(clock + 50, [task('mine'), task('unsynced')]), seen, true);
    file.content = serialize(planner(5, [task('theirs')]));
    const { engine } = makeEngine({ file });
    await engine.start();
    await idle(engine);
    expect(ids(engine.getState().planner)).toEqual(['theirs']);
    expect(backups.map((b) => JSON.parse(b).tasks.map((t: Task) => t.id))).toEqual([['mine', 'unsynced']]);
    expect(engine.getState().info).toMatch(/backup/);
  });

  it('after a reload, unsynced edits on an unchanged file are written', async () => {
    const { file } = await synced();
    localText = saved(planner(clock + 50, [task('mine'), task('unsynced')]), file.content, true);
    const { engine } = makeEngine({ file });
    await engine.start();
    await idle(engine);
    expect(ids(file.data)).toEqual(['mine', 'unsynced']);
    expect(parseRecord(localText!)).toMatchObject({ dirty: false, seen: file.content });
  });

  it('first contact (data from an older app version): newer local data is written, the file kept as a backup', async () => {
    localText = serialize(planner(900, [task('local')])); // old format: the planner alone
    const file = new FakeFile(serialize(planner(500, [task('file')])));
    const { engine } = makeEngine({ file });
    await engine.start();
    await idle(engine);
    expect(ids(file.data)).toEqual(['local']);
    expect(backups).toHaveLength(1);
    expect(ids(engine.getState().planner)).toEqual(['local']);
  });

  it('rollover alone never stamps or writes; the next real edit carries it to the file', async () => {
    const file = new FakeFile();
    const { engine, deps } = makeEngine({ file });
    await engine.start();
    engine.update((p) => addTask(p, task('old', { date: '2026-12-01' }), '2026-12-11T10:00:00.000Z'));
    await idle(engine);
    const before = { text: file.content, at: engine.getState().planner.updatedAt };
    engine.rollover();
    engine.sync();
    await idle(engine);
    expect(engine.getState().planner).toMatchObject({ updatedAt: before.at, tasks: [{ date: TODAY }] });
    expect(file.content).toBe(before.text);
    expect(engine.importText(serialize(planner(before.at, [])))).toBeNull(); // same age: no "older" warning
    expect(deps.confirm).not.toHaveBeenCalled();
  });

  it('import into an empty planner does not warn about older data', async () => {
    const { engine, deps } = makeEngine({ confirm: false });
    await engine.start();
    add(engine, 'x');
    engine.update((p) => ({ ...p, tasks: [] }));
    expect(engine.importText(serialize(planner(1, [task('old')])))).toBeNull();
    expect(deps.confirm).not.toHaveBeenCalled();
    expect(ids(engine.getState().planner)).toEqual(['old']);
  });

  it('linking a newer file backs up the differing local data it replaces', async () => {
    const { engine } = makeEngine();
    await engine.start();
    add(engine, 'mine');
    await engine.link(new FakeFile(serialize(planner(clock + 100, [task('theirs')]))));
    expect(ids(engine.getState().planner)).toEqual(['theirs']);
    expect(backups).toHaveLength(1);
  });
});

describe('parseRecord', () => {
  it('reads records and falls back to an old plain planner as possibly unsynced', () => {
    expect(parseRecord('{"text":"x","seen":"y","dirty":true}')).toEqual({ text: 'x', seen: 'y', dirty: true });
    expect(parseRecord('{"text":"x","seen":3}')).toEqual({ text: 'x', seen: null, dirty: false });
    const old = serialize(planner(1));
    expect(parseRecord(old)).toEqual({ text: old, seen: null, dirty: true });
    expect(parseRecord('{broken')).toEqual({ text: '{broken', seen: null, dirty: true });
  });
});
