// Minimal IndexedDB key-value store. Holds the planner snapshot and the sync file handle
// (handles are structured-cloneable, so they survive reloads; localStorage cannot hold them).

const DB = 'planner';
const STORE = 'kv';
let dbPromise: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbPromise.catch(() => (dbPromise = null)); // allow a retry after failure
  }
  return dbPromise;
}

async function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const tx = (await db()).transaction(STORE, mode);
  const req = op(tx.objectStore(STORE));
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result as T); // resolve only once durable
    tx.onerror = tx.onabort = () => reject(tx.error ?? req.error);
  });
}

export const kvGet = <T>(key: string) => run<T | undefined>('readonly', (s) => s.get(key));
export const kvSet = (key: string, value: unknown) => run<void>('readwrite', (s) => s.put(value, key));
export const kvKeys = () => run<IDBValidKey[]>('readonly', (s) => s.getAllKeys());
export const kvDel = (key: string) => run<void>('readwrite', (s) => s.delete(key));

const HANDLE_KEY = 'syncHandle';
export const getHandle = () => kvGet<FileSystemFileHandle>(HANDLE_KEY);
export const saveHandle = (h: FileSystemFileHandle) => kvSet(HANDLE_KEY, h);
export const clearHandle = () => kvDel(HANDLE_KEY);
