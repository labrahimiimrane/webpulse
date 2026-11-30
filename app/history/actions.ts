"use server";

import { auth } from "@clerk/nextjs/server";
import type { HistoryEntry } from "@/lib/report/history";
import type { StoreResult } from "@/lib/report/history-store";
import { clearAnalyses, deleteAnalysis, getAnalysis, isAnalysisId, listAnalyses } from "@/lib/workspace/saved-analyses";

// The signed-in user's saved analyses. The user always comes from the Clerk session, never
// from arguments. Signed out, or when the database fails, every action answers { ok: false },
// which the History UI shows as "unavailable". Errors are logged without ids or URLs.

async function asUser<T>(fn: (userId: string) => Promise<T>): Promise<StoreResult<T>> {
  try {
    // Inside the try: a failing session check is "unavailable" too, never a thrown error.
    const { userId } = await auth();
    if (!userId) return { ok: false };
    return { ok: true, value: await fn(userId) };
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
    console.error(`Account history request failed (code: ${code}).`);
    return { ok: false };
  }
}

export async function listAccountHistory(): Promise<StoreResult<HistoryEntry[]>> {
  return asUser((userId) => listAnalyses(userId));
}

/** A made-up, malformed or someone else's id is simply "missing". */
export async function getAccountHistoryEntry(id: string): Promise<StoreResult<HistoryEntry | null>> {
  return asUser((userId) => (isAnalysisId(id) ? getAnalysis(userId, id) : Promise.resolve(null)));
}

export async function deleteAccountHistoryEntry(id: string): Promise<StoreResult<void>> {
  return asUser((userId) => deleteAnalysis(userId, id));
}

export async function clearAccountHistory(): Promise<StoreResult<void>> {
  return asUser((userId) => clearAnalyses(userId));
}
