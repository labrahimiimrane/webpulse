import "server-only";

import type { PsiResponse } from "@/lib/pagespeed/schema";
import { ACCOUNT_HISTORY_LIMIT, parseHistoryEntry, type HistoryEntry } from "@/lib/report/history";
import type { Strategy } from "@/lib/website-url";
import { getDb } from "./db";
import { Prisma } from "./generated/client";
import { toSummarySnapshot } from "./summary";

export { ACCOUNT_HISTORY_LIMIT };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ids come from the browser: anything that isn't a UUID can't match a row (and would make Postgres error). */
export function isAnalysisId(id: unknown): id is string {
  return typeof id === "string" && UUID.test(id);
}

type Row = { id: string; url: string; strategy: Strategy; analyzedAt: string; savedAt: Date; snapshot: unknown };

/** A stored row as a validated `HistoryEntry`, or null when anything in it doesn't check out. */
export function rowToEntry(row: Row): HistoryEntry | null {
  return parseHistoryEntry({
    v: 1,
    id: row.id,
    url: row.url,
    strategy: row.strategy,
    analyzedAt: row.analyzedAt,
    savedAt: row.savedAt.toISOString(),
    snapshot: row.snapshot,
  });
}

/**
 * Saves one analysis to the account. The same analysis (URL + device + PSI fetch time) is
 * stored once and keeps its original id and save time. Anything beyond the newest
 * ACCOUNT_HISTORY_LIMIT is then removed.
 */
export async function saveAnalysis(
  clerkUserId: string,
  input: { url: string; strategy: Strategy; snapshot: PsiResponse },
): Promise<void> {
  const db = getDb();
  const data: Prisma.SavedAnalysisCreateManyInput = {
    clerkUserId,
    url: input.url,
    strategy: input.strategy,
    analyzedAt: input.snapshot.lighthouseResult.fetchTime,
    snapshot: input.snapshot as Prisma.InputJsonValue,
    summary: toSummarySnapshot(input.snapshot) as Prisma.InputJsonValue,
  };
  // Two single statements, each atomic on its own, rather than one transaction: from a
  // distant region the transaction's extra round trips passed Prisma's 5 s transaction
  // timeout and rolled the save back. If the trim fails, the list still shows only the newest
  // ACCOUNT_HISTORY_LIMIT and the next save trims again.
  await db.savedAnalysis.createMany({ data: [data], skipDuplicates: true });
  await db.$executeRaw(trimToLimit(clerkUserId));
}

/** Deletes everything but the user's newest ACCOUNT_HISTORY_LIMIT analyses (parameterized, user-scoped). */
export function trimToLimit(clerkUserId: string): Prisma.Sql {
  return Prisma.sql`
    DELETE FROM "SavedAnalysis"
    WHERE "clerkUserId" = ${clerkUserId}
      AND "id" NOT IN (
        SELECT "id" FROM "SavedAnalysis"
        WHERE "clerkUserId" = ${clerkUserId}
        ORDER BY "savedAt" DESC, "id" DESC
        LIMIT ${ACCOUNT_HISTORY_LIMIT}
      )`;
}

const LIST_FIELDS = { id: true, url: true, strategy: true, analyzedAt: true, savedAt: true, summary: true } as const;

/** The account's analyses, newest first, with the small summary snapshot (enough for lists and trends). */
export async function listAnalyses(clerkUserId: string): Promise<HistoryEntry[]> {
  const rows = await getDb().savedAnalysis.findMany({
    where: { clerkUserId },
    orderBy: [{ savedAt: "desc" }, { id: "desc" }],
    take: ACCOUNT_HISTORY_LIMIT,
    select: LIST_FIELDS,
  });
  return rows.flatMap((row) => rowToEntry({ ...row, snapshot: row.summary }) ?? []);
}

/** One full saved analysis owned by this user, or null (missing, someone else's, or invalid). */
export async function getAnalysis(clerkUserId: string, id: string): Promise<HistoryEntry | null> {
  if (!isAnalysisId(id)) return null;
  const row = await getDb().savedAnalysis.findFirst({
    where: { id, clerkUserId },
    select: { id: true, url: true, strategy: true, analyzedAt: true, savedAt: true, snapshot: true },
  });
  return row ? rowToEntry(row) : null;
}

/** Deletes one analysis if this user owns it; anything else is a no-op. */
export async function deleteAnalysis(clerkUserId: string, id: string): Promise<void> {
  if (!isAnalysisId(id)) return;
  await getDb().savedAnalysis.deleteMany({ where: { id, clerkUserId } });
}

export async function clearAnalyses(clerkUserId: string): Promise<void> {
  await getDb().savedAnalysis.deleteMany({ where: { clerkUserId } });
}
