import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-preview.json";
import { psiResponseSchema, type PsiResponse } from "@/lib/pagespeed/schema";
import { createHistoryEntry, HISTORY_LIMIT, toHistorySnapshot, type HistoryEntry } from "./history";
import { clearHistory, deleteHistory, getHistoryEntry, listHistory, saveHistory } from "./history-store";

const base = toHistorySnapshot(psiResponseSchema.parse(fixture));

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/** Entry n: its own site and fetch time, saved n minutes after the first. */
function entry(n: number): HistoryEntry {
  const minute = (m: number) => `2026-11-27T${String(10 + Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00.000Z`;
  const snapshot: PsiResponse = { ...base, lighthouseResult: { ...base.lighthouseResult, fetchTime: minute(n) } };
  return createHistoryEntry({ url: `https://site${n}.example.com/`, strategy: "mobile", snapshot }, { id: uuid(n), savedAt: minute(n) });
}

/** Writes or counts rows straight in the store, bypassing history-store's validation. */
function raw<T>(work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("webpulse", 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const request = work(db.transaction("history", "readwrite").objectStore("history"));
      request.onsuccess = () => {
        db.close();
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    };
  });
}

const ids = async () => {
  const result = await listHistory();
  if (!result.ok) throw new Error("store unavailable");
  return result.value.map((item) => item.id);
};

beforeEach(() => {
  // A fresh, empty IndexedDB for every test.
  globalThis.indexedDB = new IDBFactory();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("history store", () => {
  it("starts empty", async () => {
    expect(await listHistory()).toEqual({ ok: true, value: [] });
  });

  it("lists saved analyses newest first", async () => {
    for (const n of [1, 3, 2]) expect(await saveHistory(entry(n))).toEqual({ ok: true, value: undefined });
    expect(await ids()).toEqual([uuid(3), uuid(2), uuid(1)]);
  });

  it("keeps one entry, with its original id, when the same analysis is saved again", async () => {
    await saveHistory(entry(1));
    await saveHistory({ ...entry(1), id: uuid(99) });
    expect(await ids()).toEqual([uuid(1)]);
  });

  it(`keeps only the newest ${HISTORY_LIMIT} and evicts the oldest`, async () => {
    for (let n = 1; n <= HISTORY_LIMIT + 1; n++) await saveHistory(entry(n));
    const kept = await ids();
    expect(kept).toHaveLength(HISTORY_LIMIT);
    expect(kept[0]).toBe(uuid(HISTORY_LIMIT + 1));
    expect(kept).not.toContain(uuid(1));
    expect(await raw((store) => store.count())).toBe(HISTORY_LIMIT);
  });

  it("hides and deletes a stored row that fails validation", async () => {
    await saveHistory(entry(1));
    await raw((store) => store.put({ id: "bad", note: "not a history entry" }));
    expect(await raw((store) => store.count())).toBe(2);

    expect(await ids()).toEqual([uuid(1)]);
    expect(await raw((store) => store.get("bad"))).toBeUndefined();
  });

  it("drops the oldest entry and retries once when storage is full", async () => {
    await saveHistory(entry(1));
    await saveHistory(entry(2));
    const put = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("Storage is full", "QuotaExceededError");
    });
    // Later calls fall through to the real put.
    vi.mocked(IDBObjectStore.prototype.put).mockImplementation(function (this: IDBObjectStore, ...args) {
      return put.apply(this, args);
    });

    expect(await saveHistory(entry(3))).toEqual({ ok: true, value: undefined });
    expect(await ids()).toEqual([uuid(3), uuid(2)]);
  });

  it("reports unavailable, and stores nothing new, on any other storage error", async () => {
    await saveHistory(entry(1));
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("Something else", "InvalidStateError");
    });

    expect(await saveHistory(entry(2))).toEqual({ ok: false });
    vi.restoreAllMocks();
    expect(await ids()).toEqual([uuid(1)]);
  });

  it("finds one saved entry by id, or null", async () => {
    await saveHistory(entry(1));
    const found = await getHistoryEntry(uuid(1));
    expect(found.ok && found.value?.url).toBe("https://site1.example.com/");
    expect(await getHistoryEntry(uuid(2))).toEqual({ ok: true, value: null });
  });

  it("deletes one entry, and clears all", async () => {
    for (const n of [1, 2, 3]) await saveHistory(entry(n));
    await deleteHistory(uuid(2));
    expect(await ids()).toEqual([uuid(3), uuid(1)]);
    await clearHistory();
    expect(await ids()).toEqual([]);
  });

  it("resolves unavailable instead of throwing when IndexedDB is missing", async () => {
    vi.stubGlobal("indexedDB", undefined);
    await expect(listHistory()).resolves.toEqual({ ok: false });
    await expect(saveHistory(entry(1))).resolves.toEqual({ ok: false });
    await expect(getHistoryEntry(uuid(1))).resolves.toEqual({ ok: false });
    await expect(deleteHistory(uuid(1))).resolves.toEqual({ ok: false });
    await expect(clearHistory()).resolves.toEqual({ ok: false });
  });
});
