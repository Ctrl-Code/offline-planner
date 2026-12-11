// Browser implementations of the sync engine's storage interfaces.
import { clearHandle, getHandle, kvDel, kvGet, kvKeys, kvSet, saveHandle } from './idb';
import { newId } from './planner';
import type { FileLinks, LocalStore, SyncFile } from './sync';

const KEY = 'planner';
const LS_KEY = 'planner-data'; // fallback, only present when it is newer than IndexedDB
const BACKUP = 'planner-backup-'; // + time in ms (+ suffix)

export const localStore: LocalStore = {
  async load() {
    return localStorage.getItem(LS_KEY) ?? (await kvGet<string>(KEY)) ?? null;
  },
  async save(text) {
    try {
      await kvSet(KEY, text);
      localStorage.removeItem(LS_KEY);
    } catch {
      localStorage.setItem(LS_KEY, text); // throws (and is reported) if this fails too
    }
  },
  async backup(text) {
    const key = `${BACKUP}${Date.now()}-${newId().slice(0, 8)}`;
    await kvSet(key, text).catch(() => localStorage.setItem(key, text));
  },
  async listBackups() {
    const found = new Map<string, string>();
    for (const key of Object.keys(localStorage)) if (key.startsWith(BACKUP)) found.set(key, localStorage.getItem(key)!);
    try {
      for (const key of await kvKeys())
        if (String(key).startsWith(BACKUP)) found.set(String(key), (await kvGet<string>(String(key)))!);
    } catch (e) {
      if (!found.size) throw e; // IndexedDB unavailable: still show the fallback copies
    }
    return [...found]
      .map(([key, text]) => ({ key, text, at: parseInt(key.slice(BACKUP.length), 10) }))
      .sort((a, b) => b.at - a.at);
  },
  async deleteBackup(key) {
    localStorage.removeItem(key);
    await kvDel(key);
  },
};

class HandleFile implements SyncFile {
  constructor(readonly handle: FileSystemFileHandle) {}
  get name() {
    return this.handle.name;
  }
  async read() {
    return (await this.handle.getFile()).text();
  }
  async write(text: string) {
    const w = await this.handle.createWritable(); // writes to a temp file, swapped in on close
    try {
      await w.write(text);
      await w.close();
    } catch (e) {
      await w.abort().catch(() => {});
      throw e;
    }
  }
  async requestPermission() {
    return (await this.handle.requestPermission({ mode: 'readwrite' })) === 'granted';
  }
}

export const fileApiSupported = typeof window !== 'undefined' && !!window.showOpenFilePicker && !!window.showSaveFilePicker;

export const fileLinks: FileLinks | null = fileApiSupported
  ? {
      async restore() {
        const handle = await getHandle();
        if (!handle) return null;
        return { file: new HandleFile(handle), granted: (await handle.queryPermission({ mode: 'readwrite' })) === 'granted' };
      },
      remember: (file) => saveHandle((file as HandleFile).handle),
      forget: clearHandle,
    }
  : null;

const types = [{ description: 'Planner JSON', accept: { 'application/json': ['.json'] } }];

/** Opens the picker; null if the user cancelled or refused write access. */
export async function pickSyncFile(create: boolean): Promise<SyncFile | null> {
  try {
    const handle = create
      ? await window.showSaveFilePicker!({ suggestedName: 'planner.json', types })
      : (await window.showOpenFilePicker!({ types }))[0];
    const file = new HandleFile(handle);
    return (await file.requestPermission()) ? file : null;
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return null;
    throw e;
  }
}

export function downloadJSON(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
