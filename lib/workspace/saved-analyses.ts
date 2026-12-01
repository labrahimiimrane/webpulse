import "server-only";

import type { PsiResponse } from "@/lib/pagespeed/schema";
import {
  ACCOUNT_HISTORY_LIMIT,
  MONITOR_RUNS_KEPT,
  MONITOR_SITE_LIMIT,
  parseHistoryEntry,
  type AnalysisSource,
  type HistoryEntry,
} from "@/lib/report/history";
import type { Strategy } from "@/lib/website-url";
import { getDb } from "./db";
import { Prisma } from "./generated/client";
import { toSummarySnapshot } from "./summary";

export { ACCOUNT_HISTORY_LIMIT, MONITOR_RUNS_KEPT };

/**
 * The most automatic runs one account keeps (and lists): every monitored website on both
 * devices. Saving enforces it account-wide, so runs of websites no longer monitored age out.
 */
export const MONITOR_ACCOUNT_LIMIT = MONITOR_RUNS_KEPT * MONITOR_SITE_LIMIT * 2;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ids come from the browser: anything that isn't a UUID can't match a row (and would make Postgres error). */
export function isAnalysisId(id: unknown): id is string {
  return typeof id === "string" && UUID.test(id);
}

type Row = {
  id: string;
  url: string;
  strategy: Strategy;
  analyzedAt: string;
  savedAt: Date;
  snapshot: unknown;
  source?: AnalysisSource;
};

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
    ...(row.source ? { source: row.source } : {}),
  });
}

/**
 * Saves one analysis to the account. The same analysis (URL + device + PSI fetch time) is
 * stored once and keeps its original id and save time. A manual save then trims to the newest
 * ACCOUNT_HISTORY_LIMIT manual analyses. A monitor run is only inserted: the cron applies
 * trimMonitorHistory once the run is known to be kept, so a run discarded because its monitor
 * was removed mid-check never costs an older run. One source never trims the other.
 */
export async function saveAnalysis(
  clerkUserId: string,
  input: { url: string; strategy: Strategy; snapshot: PsiResponse },
  source: AnalysisSource = "manual",
): Promise<void> {
  const db = getDb();
  const data: Prisma.SavedAnalysisCreateManyInput = {
    clerkUserId,
    url: input.url,
    strategy: input.strategy,
    analyzedAt: input.snapshot.lighthouseResult.fetchTime,
    snapshot: input.snapshot as Prisma.InputJsonValue,
    summary: toSummarySnapshot(input.snapshot) as Prisma.InputJsonValue,
    source,
  };
  // Two single statements, each atomic on its own, rather than one transaction: from a
  // distant region the transaction's extra round trips passed Prisma's 5 s transaction
  // timeout and rolled the save back. If the trim fails, lists still cap what they show and
  // the next save trims again.
  await db.savedAnalysis.createMany({ data: [data], skipDuplicates: true });
  if (source === "manual") await db.$executeRaw(trimToLimit(clerkUserId));
}

/**
 * Monitor retention for one kept run: the newest MONITOR_RUNS_KEPT runs for this website and
 * device, then the account's MONITOR_ACCOUNT_LIMIT across every website. Never touches manual rows.
 */
export async function trimMonitorHistory(clerkUserId: string, url: string, strategy: Strategy): Promise<void> {
  const db = getDb();
  await db.$executeRaw(trimMonitorRuns(clerkUserId, url, strategy));
  await db.$executeRaw(trimMonitorAccount(clerkUserId));
}

/** Deletes all but the account's newest MONITOR_ACCOUNT_LIMIT monitor runs across every website. */
export function trimMonitorAccount(clerkUserId: string): Prisma.Sql {
  return Prisma.sql`
    DELETE FROM "SavedAnalysis"
    WHERE "clerkUserId" = ${clerkUserId}
      AND "source" = 'monitor'
      AND "id" NOT IN (
        SELECT "id" FROM "SavedAnalysis"
        WHERE "clerkUserId" = ${clerkUserId} AND "source" = 'monitor'
        ORDER BY "savedAt" DESC, "id" DESC
        LIMIT ${MONITOR_ACCOUNT_LIMIT}
      )`;
}

/** Deletes all but the user's newest ACCOUNT_HISTORY_LIMIT manual analyses (parameterized, user-scoped). */
export function trimToLimit(clerkUserId: string): Prisma.Sql {
  return Prisma.sql`
    DELETE FROM "SavedAnalysis"
    WHERE "clerkUserId" = ${clerkUserId}
      AND "source" = 'manual'
      AND "id" NOT IN (
        SELECT "id" FROM "SavedAnalysis"
        WHERE "clerkUserId" = ${clerkUserId} AND "source" = 'manual'
        ORDER BY "savedAt" DESC, "id" DESC
        LIMIT ${ACCOUNT_HISTORY_LIMIT}
      )`;
}

/** Deletes all but the newest MONITOR_RUNS_KEPT monitor runs for one user, website and device. */
export function trimMonitorRuns(clerkUserId: string, url: string, strategy: Strategy): Prisma.Sql {
  return Prisma.sql`
    DELETE FROM "SavedAnalysis"
    WHERE "clerkUserId" = ${clerkUserId}
      AND "source" = 'monitor'
      AND "url" = ${url}
      AND "strategy" = ${strategy}::"Strategy"
      AND "id" NOT IN (
        SELECT "id" FROM "SavedAnalysis"
        WHERE "clerkUserId" = ${clerkUserId} AND "source" = 'monitor'
          AND "url" = ${url} AND "strategy" = ${strategy}::"Strategy"
        ORDER BY "savedAt" DESC, "id" DESC
        LIMIT ${MONITOR_RUNS_KEPT}
      )`;
}

const LIST_FIELDS = { id: true, url: true, strategy: true, analyzedAt: true, savedAt: true, summary: true, source: true } as const;

/**
 * The account's analyses, newest first, with the small summary snapshot (enough for lists and
 * trends): up to ACCOUNT_HISTORY_LIMIT manual ones plus the account's monitor runs.
 */
export async function listAnalyses(clerkUserId: string): Promise<HistoryEntry[]> {
  const db = getDb();
  const query = (source: AnalysisSource, take: number) =>
    db.savedAnalysis.findMany({
      where: { clerkUserId, source },
      orderBy: [{ savedAt: "desc" }, { id: "desc" }],
      take,
      select: LIST_FIELDS,
    });
  const [manual, monitor] = await Promise.all([query("manual", ACCOUNT_HISTORY_LIMIT), query("monitor", MONITOR_ACCOUNT_LIMIT)]);
  return [...manual, ...monitor]
    .sort((a, b) => b.savedAt.getTime() - a.savedAt.getTime() || (a.id < b.id ? 1 : -1))
    .flatMap((row) => rowToEntry({ ...row, snapshot: row.summary }) ?? []);
}

/** One full saved analysis owned by this user, or null (missing, someone else's, or invalid). */
export async function getAnalysis(clerkUserId: string, id: string): Promise<HistoryEntry | null> {
  if (!isAnalysisId(id)) return null;
  const row = await getDb().savedAnalysis.findFirst({
    where: { id, clerkUserId },
    select: { id: true, url: true, strategy: true, analyzedAt: true, savedAt: true, snapshot: true, source: true },
  });
  return row ? rowToEntry(row) : null;
}

/** Deletes one analysis if this user owns it; anything else is a no-op. */
export async function deleteAnalysis(clerkUserId: string, id: string): Promise<void> {
  if (!isAnalysisId(id)) return;
  await getDb().savedAnalysis.deleteMany({ where: { id, clerkUserId } });
}

/**
 * Deletes one monitor run by its identity (user, website, device and PSI fetch time). Used when a
 * scheduled check finishes after its monitor was removed or its account deleted.
 */
export async function deleteMonitorRun(clerkUserId: string, url: string, strategy: Strategy, analyzedAt: string): Promise<void> {
  await getDb().savedAnalysis.deleteMany({ where: { clerkUserId, url, strategy, analyzedAt, source: "monitor" } });
}

export async function clearAnalyses(clerkUserId: string): Promise<void> {
  await getDb().savedAnalysis.deleteMany({ where: { clerkUserId } });
}
