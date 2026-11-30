"use client";

import { useMemo } from "react";
import { useAuth } from "@clerk/nextjs";
import {
  clearAccountHistory,
  deleteAccountHistoryEntry,
  getAccountHistoryEntry,
  listAccountHistory,
} from "@/app/history/actions";
import { ACCOUNT_HISTORY_LIMIT, HISTORY_LIMIT, type HistoryEntry } from "@/lib/report/history";
import { clearHistory, deleteHistory, getHistoryEntry, listHistory, type StoreResult } from "@/lib/report/history-store";

export type HistorySource = {
  /** Signed in: the account's saved analyses. Signed out: this browser's. */
  kind: "account" | "browser";
  limit: number;
  list: () => Promise<StoreResult<HistoryEntry[]>>;
  get: (id: string) => Promise<StoreResult<HistoryEntry | null>>;
  remove: (id: string) => Promise<StoreResult<void>>;
  clear: () => Promise<StoreResult<void>>;
};

/**
 * Server action calls can reject on their own (offline, a stale action id after a deploy).
 * The History components rely on the StoreResult contract that a call never throws, so a
 * rejected call becomes { ok: false }, the same "unavailable" state as a database error.
 */
export function neverThrows<A extends unknown[], T>(
  action: (...args: A) => Promise<StoreResult<T>>,
): (...args: A) => Promise<StoreResult<T>> {
  return (...args) => action(...args).catch((): StoreResult<T> => ({ ok: false }));
}

const ACCOUNT: HistorySource = {
  kind: "account",
  limit: ACCOUNT_HISTORY_LIMIT,
  list: neverThrows(listAccountHistory),
  get: neverThrows(getAccountHistoryEntry),
  remove: neverThrows(deleteAccountHistoryEntry),
  clear: neverThrows(clearAccountHistory),
};

const BROWSER: HistorySource = {
  kind: "browser",
  limit: HISTORY_LIMIT,
  list: listHistory,
  get: getHistoryEntry,
  remove: deleteHistory,
  clear: clearHistory,
};

/** Where History reads from, or null while Clerk is still loading the session. */
export function useHistorySource(): HistorySource | null {
  const { isLoaded, isSignedIn } = useAuth();
  return useMemo(() => (isLoaded ? (isSignedIn ? ACCOUNT : BROWSER) : null), [isLoaded, isSignedIn]);
}
