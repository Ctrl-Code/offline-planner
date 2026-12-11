// Storage sync engine. All file I/O runs through one serial queue, so there is never more
// than one read or write in flight. Every file sync reads first. A change made elsewhere is
// detected by comparing the file's text with the text this device last read or wrote (`seen`),
// not by timestamps, so a device with a slow clock is still noticed. Unwritten edits are then
// replayed on top of the file. Without a shared `seen` (first contact), newest `updatedAt` wins.

import {
  decideLink,
  decideSync,
  emptyPlanner,
  isEmptyPlanner,
  parsePlanner,
  rollover,
  sameData,
  serialize,
  type Planner,
} from './planner';

/** What `LocalStore` holds: the planner plus what this device knows about the file. */
export interface LocalRecord {
  text: string; // the planner JSON
  seen: string | null; // file text last read or written
  dirty: boolean; // edits not yet written to the file
}

/** Older versions stored the planner JSON alone; it has no string `text` key. */
export function parseRecord(raw: string): LocalRecord {
  try {
    const o = JSON.parse(raw);
    if (o && typeof o === 'object' && typeof o.text === 'string')
      return { text: o.text, seen: typeof o.seen === 'string' ? o.seen : null, dirty: o.dirty === true };
  } catch {
    // not JSON: returned as is, and fails planner validation
  }
  return { text: raw, seen: null, dirty: true }; // unknown history: treat as possibly unsynced
}

export interface LocalStore {
  load(): Promise<string | null>;
  save(text: string): Promise<void>;
  backup(text: string): Promise<void>;
  listBackups(): Promise<Backup[]>;
  deleteBackup(key: string): Promise<void>;
}

export interface Backup {
  key: string;
  at: number;
  text: string; // as stored; may be unreadable
}

export interface SyncFile {
  name: string;
  read(): Promise<string>;
  write(text: string): Promise<void>;
  requestPermission(): Promise<boolean>;
}

export interface FileLinks {
  restore(): Promise<{ file: SyncFile; granted: boolean } | null>;
  remember(file: SyncFile): Promise<void>;
  forget(): Promise<void>;
}

export type SyncStatus =
  | { kind: 'none' }
  | { kind: 'ok'; fileName: string; at: number }
  | { kind: 'reconnect'; fileName: string }
  | { kind: 'error'; fileName: string; message: string };

export interface EngineState {
  ready: boolean;
  planner: Planner;
  sync: SyncStatus;
  localError: string | null;
  info: string | null; // one-off message, e.g. that a backup was made
}

export interface EngineDeps {
  local: LocalStore;
  links: FileLinks | null;
  today(): string;
  now(): number;
  confirm(message: string): boolean;
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const fmt = (ms: number) => (ms ? new Date(ms).toLocaleString() : 'never');

export class SyncEngine {
  private state: EngineState = { ready: false, planner: emptyPlanner(), sync: { kind: 'none' }, localError: null, info: null };
  private file: SyncFile | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private syncQueued = false;
  private seen: string | null = null; // file text last read or written; null = no shared history
  private dirty = false; // edits not yet in the file (survives reloads, unlike `pending`)
  private pending: ((p: Planner) => Planner)[] = []; // this session's edits not yet in the file
  private loadFailed = false;
  private locked = false; // Delete all, or a backup before replacing data
  private inFlight = 0;
  private listeners = new Set<() => void>();

  constructor(private deps: EngineDeps) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getState = () => this.state;
  /** True while a file or local write has not finished (used to warn before closing). */
  get busy() {
    return this.inFlight > 0;
  }
  /** Edits wait until storage has loaded, and while a linked file awaits permission (its data may be newer). */
  get canEdit() {
    return this.state.ready && !this.loadFailed && !this.locked && this.state.sync.kind !== 'reconnect';
  }

  private set(patch: Partial<EngineState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn());
  }

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    this.inFlight++;
    const run = this.queue.then(job).finally(() => this.inFlight--);
    this.queue = run.catch(() => {});
    return run;
  }

  private saveLocal() {
    const record: LocalRecord = { text: serialize(this.state.planner), seen: this.seen, dirty: this.dirty };
    this.inFlight++;
    this.deps.local
      .save(JSON.stringify(record))
      .then(
        () => this.state.localError && this.set({ localError: null }),
        (e) => this.set({ localError: `Could not save on this device: ${errText(e)}` }),
      )
      .finally(() => this.inFlight--);
  }

  private load(p: Planner) {
    this.set({ planner: p });
    this.saveLocal();
  }

  dismissInfo() {
    this.set({ info: null });
  }

  start(): Promise<void> {
    return this.enqueue(async () => {
      try {
        const raw = await this.deps.local.load();
        if (raw) {
          const { text, seen, dirty } = parseRecord(raw);
          const r = parsePlanner(text);
          if (r.ok) {
            this.set({ planner: r.planner });
            [this.seen, this.dirty] = [seen, dirty];
          } else {
            await this.deps.local.backup(text);
            this.set({ localError: `Saved data on this device was unreadable (${r.error}); a backup copy was kept.` });
          }
        }
      } catch (e) {
        this.loadFailed = true; // editing now could overwrite data we could not read
        this.set({ localError: `Could not read data on this device, reload to retry: ${errText(e)}` });
        return;
      }
      const link = await this.deps.links?.restore().catch((e) => {
        this.set({ localError: `Could not restore the linked sync file, link it again: ${errText(e)}` });
        return null;
      });
      if (link) {
        this.file = link.file;
        if (link.granted) await this.reconcile();
        else this.set({ sync: { kind: 'reconnect', fileName: link.file.name } });
      } else this.seen = null; // what was seen belongs to a file that is no longer linked
      this.set({ ready: true });
      this.rollover();
    });
  }

  /** Apply an edit. Ignored until storage has loaded. */
  update(fn: (p: Planner) => Planner) {
    if (!this.canEdit) return;
    const cur = this.state.planner;
    const next = fn(cur);
    if (next === cur) return;
    this.dirty = true;
    if (this.file) this.pending.push(fn);
    this.load(this.stamp(next, cur.updatedAt));
    this.sync();
  }

  private stamp(p: Planner, after: number): Planner {
    return { ...p, updatedAt: Math.max(this.deps.now(), after + 1) };
  }

  /**
   * Carry unfinished past tasks to today. Not an edit: it does not change `updatedAt`, is not
   * replayed and does not by itself write the file, so a stale device opening on a new day never
   * looks newer than the file. It reaches the file with the next real edit. Runs while waiting
   * for Reconnect too, as it only changes this device's copy.
   */
  rollover() {
    if (!this.state.ready || this.loadFailed || this.locked) return;
    const cur = this.state.planner;
    const next = rollover(cur, this.deps.today());
    if (next !== cur) this.load(next);
  }

  /** Read the file and write or load as needed. Coalesces: at most one waiting sync. */
  sync() {
    if (!this.file || this.state.sync.kind === 'reconnect' || this.syncQueued) return;
    this.syncQueued = true;
    void this.enqueue(async () => {
      this.syncQueued = false; // edits from here on queue another pass
      await this.reconcile();
    });
  }

  private async reconcile() {
    const file = this.file;
    if (!file) return;
    const fileName = file.name;
    try {
      const text = await file.read();
      const local = this.state.planner; // as of *after* the read
      const differs = (p: Planner) => !sameData(rollover(local, this.deps.today()), rollover(p, this.deps.today()));
      let write = this.dirty || !text.trim();
      if (text.trim() && text !== this.seen) {
        const r = parsePlanner(text);
        if (!r.ok) {
          this.set({ sync: { kind: 'error', fileName, message: `Sync file is unreadable (${r.error}). It was not overwritten.` } });
          return;
        }
        const inFile = r.planner;
        if (this.seen !== null && this.pending.length) {
          // Changed elsewhere while this session has unwritten edits: replay them on the file's data.
          const merged = this.pending.reduce((p, fn) => fn(p), inFile);
          write = merged !== inFile;
          this.load(write ? this.stamp(merged, inFile.updatedAt) : merged);
        } else if (this.seen !== null || decideSync(local, text).kind === 'adopt') {
          // Changed elsewhere (whatever its timestamp), or newer on first contact: load it. Edits
          // that cannot be replayed (made before a reload) are backed up first.
          if (this.dirty && !isEmptyPlanner(local) && differs(inFile))
            await this.backupLocked(serialize(local), `${fileName} changed elsewhere and was loaded. This device's unsynced version was saved as a backup (Delete data dialog).`);
          this.load(inFile);
          write = false;
        } else {
          // First contact and this device is not older: write, keeping the file's version as a backup.
          write = differs(inFile);
          if (write && !isEmptyPlanner(inFile))
            await this.backupLocked(text, `This device's version was written to ${fileName}. The file's previous version was saved as a backup (Delete data dialog).`);
        }
      }
      const included = this.pending.length;
      const out = serialize(this.state.planner);
      if (write) await file.write(out);
      this.pending.splice(0, included); // edits made during the write stay pending
      this.seen = write ? out : text;
      this.dirty = this.pending.length > 0;
      this.saveLocal();
      this.set({ sync: { kind: 'ok', fileName, at: this.deps.now() } });
      this.rollover();
    } catch (e) {
      this.set({ sync: { kind: 'error', fileName, message: `Sync failed: ${errText(e)}` } });
    }
  }

  /** Edits are refused meanwhile, so none can slip in after the copy was taken. */
  private async backupLocked(text: string, info: string) {
    this.locked = true;
    this.set({});
    try {
      await this.deps.local.backup(text);
    } finally {
      this.locked = false;
    }
    this.set({ info });
  }

  /** Link a picked file. Resolves to an error message, or null on success. */
  link(file: SyncFile): Promise<string | null> {
    return this.enqueue(async () => {
      this.locked = true; // no edits while deciding which version wins
      this.set({});
      try {
        const text = await file.read();
        const local = this.state.planner;
        const d = decideLink(this.state.planner, text);
        if (d.kind === 'corrupt') return `"${file.name}" is not a valid planner file (${d.error}). It was not changed.`;
        let adopt = d.kind === 'adopt' ? d.planner : null;
        if (
          d.kind === 'ask' &&
          !this.deps.confirm(
            `"${file.name}" already has planner data (last changed ${fmt(d.planner.updatedAt)}).\n` +
              `This device's data is newer (${fmt(this.state.planner.updatedAt)}).\n\n` +
              `OK: keep this device's data and write it to the file.\nCancel: load the file's data instead.\n\nEither way, the other version is saved as a backup.`,
          )
        )
          adopt = d.planner;
        const write = !adopt && d.kind !== 'same';
        // Whichever version loses is kept as a backup, unless it is empty or holds the same data.
        const loser = adopt ? local : write && text.trim() ? (parsePlanner(text) as { planner: Planner }).planner : null;
        if (loser && !isEmptyPlanner(loser) && !sameData(loser, adopt ?? local)) {
          await this.deps.local.backup(serialize(loser));
          this.set({ info: `The version that was not kept (${adopt ? 'this device' : file.name}) was saved as a backup (Delete data dialog).` });
        }
        if (adopt) this.load(adopt);
        const out = this.state.planner;
        if (write) await file.write(serialize(out));
        this.file = file;
        this.seen = write ? serialize(out) : text;
        this.pending = [];
        this.dirty = false;
        this.saveLocal();
        await this.deps.links?.remember(file);
        this.set({ sync: { kind: 'ok', fileName: file.name, at: this.deps.now() } });
        this.rollover();
        return null;
      } catch (e) {
        return `Could not link "${file.name}": ${errText(e)}`;
      } finally {
        this.locked = false;
        this.set({});
      }
    });
  }

  /** Call directly from a click handler: permission prompts need a user gesture. */
  async reconnect() {
    const file = this.file;
    if (!file || this.state.sync.kind !== 'reconnect') return;
    if (!(await file.requestPermission().catch(() => false))) return;
    await this.enqueue(async () => {
      this.set({ sync: { kind: 'ok', fileName: file.name, at: 0 } });
      await this.reconcile();
    });
  }

  unlink(): Promise<void> {
    return this.enqueue(async () => {
      this.file = null;
      this.seen = null;
      this.pending = [];
      this.set({ sync: { kind: 'none' } });
      this.saveLocal();
      await this.deps.links?.forget();
    });
  }

  /**
   * Remove all tasks and notes, here and in the linked file, after backing them up. Not an edit:
   * it never enters `pending`, so it cannot be replayed over data that was not backed up.
   * Resolves to an error message (nothing deleted), or null.
   */
  deleteAll(): Promise<string | null> {
    return this.enqueue(async () => {
      if (!this.canEdit) return 'Nothing was deleted: storage is not ready, or the sync file needs reconnecting.';
      this.locked = true; // an edit made now would be deleted without being in the backup
      this.set({});
      try {
        const file = this.file;
        const text = file ? await file.read() : '';
        const local = this.state.planner;
        let inFile: Planner | null = null;
        if (text.trim()) {
          const r = parsePlanner(text);
          if (!r.ok) return `Nothing was deleted: the sync file is unreadable (${r.error}).`;
          inFile = r.planner;
        }
        let current = local;
        if (inFile && this.seen !== null && text !== this.seen) current = this.pending.reduce((p, fn) => fn(p), inFile);
        else if (inFile && inFile.updatedAt > local.updatedAt) current = inFile;
        // If this device and the file disagree, keep a copy of each version.
        const copies: Planner[] = [];
        for (const p of [current, local, inFile])
          if (p && !isEmptyPlanner(p) && !copies.some((c) => sameData(c, p))) copies.push(p);
        for (const p of copies) await this.deps.local.backup(serialize(p));

        const empty = this.stamp(emptyPlanner(), Math.max(current.updatedAt, local.updatedAt, inFile?.updatedAt ?? 0));
        if (file) await file.write(serialize(empty));
        this.pending = [];
        this.seen = file ? serialize(empty) : null;
        this.dirty = false;
        this.load(empty);
        if (file) this.set({ sync: { kind: 'ok', fileName: file.name, at: this.deps.now() } });
        return null;
      } catch (e) {
        return `Nothing was deleted: ${errText(e)}`;
      } finally {
        this.locked = false;
        this.set({});
      }
    });
  }

  /** Replace all data from an imported JSON text. Returns an error message, or null. */
  importText(text: string): string | null {
    if (!this.canEdit) return 'Storage is not ready yet.';
    const r = parsePlanner(text);
    if (!r.ok) return `Not a valid planner file: ${r.error}`;
    const cur = this.state.planner;
    // `updatedAt` only moves on real edits (rollover leaves it alone), so this compares real changes.
    if (
      !isEmptyPlanner(cur) &&
      r.planner.updatedAt < cur.updatedAt &&
      !this.deps.confirm(
        `The imported data (last changed ${fmt(r.planner.updatedAt)}) is older than the data here (last changed ${fmt(cur.updatedAt)}).\n\nReplace it anyway?`,
      )
    )
      return null;
    this.update(() => ({ ...r.planner }));
    return null;
  }
}
