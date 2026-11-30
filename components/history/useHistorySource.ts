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

const ACCOUNT: HistorySource = {
  kind: "account",
  limit: ACCOUNT_HISTORY_LIMIT,
  list: listAccountHistory,
  get: getAccountHistoryEntry,
  remove: deleteAccountHistoryEntry,
  clear: clearAccountHistory,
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
