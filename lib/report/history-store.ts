// Browser-only IndexedDB store for saved analyses (call from client components).
// Storage can be missing, blocked or full, so every call resolves to a result instead of
// throwing: a storage problem must never break a report.
import { addHistoryEntry, historyKey, parseHistoryEntry, sortHistory, type HistoryEntry } from "./history";

const DB_NAME = "webpulse";
const DB_VERSION = 1;
const STORE = "history";

export type Unavailable = { ok: false };
export type StoreResult<T> = { ok: true; value: T } | Unavailable;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB unavailable"));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("IndexedDB blocked"));
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function withDb<T>(fn: (db: IDBDatabase) => Promise<T>): Promise<StoreResult<T>> {
  let db: IDBDatabase | undefined;
  try {
    db = await openDb();
    return { ok: true, value: await fn(db) };
  } catch {
    return { ok: false };
  } finally {
    db?.close();
  }
}

/** Valid entries, newest first. Entries that fail validation are deleted. */
async function readAll(db: IDBDatabase): Promise<HistoryEntry[]> {
  const tx = db.transaction(STORE, "readwrite");
  const store = tx.objectStore(STORE);
  const raw = await new Promise<unknown[]>((resolve, reject) => {
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const valid: HistoryEntry[] = [];
  for (const item of raw) {
    const entry = parseHistoryEntry(item);
    if (entry) valid.push(entry);
    else {
      const id = typeof item === "object" && item !== null ? (item as { id?: unknown }).id : undefined;
      if (typeof id === "string") store.delete(id);
    }
  }
  await done(tx);
  return sortHistory(valid);
}

export function listHistory(): Promise<StoreResult<HistoryEntry[]>> {
  return withDb(readAll);
}

export function getHistoryEntry(id: string): Promise<StoreResult<HistoryEntry | null>> {
  return withDb(async (db) => (await readAll(db)).find((entry) => entry.id === id) ?? null);
}

async function writeNext(db: IDBDatabase, current: HistoryEntry[], entry: HistoryEntry): Promise<void> {
  const next = addHistoryEntry(current, entry);
  if (next === current) return;
  const keep = new Set(next.map((item) => item.id));
  const tx = db.transaction(STORE, "readwrite");
  const store = tx.objectStore(STORE);
  store.put(entry);
  for (const item of current) if (!keep.has(item.id)) store.delete(item.id);
  await done(tx);
}

/** Saves one analysis unless already saved. A full quota drops the oldest entry and retries once. */
export function saveHistory(entry: HistoryEntry): Promise<StoreResult<void>> {
  return withDb(async (db) => {
    const current = await readAll(db);
    if (current.some((item) => historyKey(item) === historyKey(entry))) return;
    try {
      await writeNext(db, current, entry);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "QuotaExceededError") || current.length === 0) throw error;
      const oldest = current[current.length - 1];
      await deleteIn(db, oldest.id);
      await writeNext(db, current.slice(0, -1), entry);
    }
  });
}

async function deleteIn(db: IDBDatabase, id: string): Promise<void> {
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(id);
  await done(tx);
}

export function deleteHistory(id: string): Promise<StoreResult<void>> {
  return withDb((db) => deleteIn(db, id));
}

export function clearHistory(): Promise<StoreResult<void>> {
  return withDb(async (db) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).clear();
    await done(tx);
  });
}
