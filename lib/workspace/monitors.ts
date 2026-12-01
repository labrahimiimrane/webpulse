import "server-only";

import type { PageSpeedErrorKind } from "@/lib/pagespeed/client";
import { MONITOR_SITE_LIMIT } from "@/lib/report/history";
import type { Strategy } from "@/lib/website-url";
import { getDb } from "./db";

export { MONITOR_SITE_LIMIT };

/** A monitor is due when it was never checked, or last checked more than this long ago. */
export const MONITOR_DUE_AFTER_MS = 20 * 60 * 60 * 1000;

export type MonitorView = {
  url: string;
  strategy: Strategy;
  lastRunAt: string | null;
  lastStatus: "ok" | "failed" | null;
  lastErrorKind: string | null;
};

export type DueMonitor = { id: string; clerkUserId: string; url: string; strategy: Strategy };

export type AddMonitorResult = { ok: true } | { ok: false; reason: "limit" | "duplicate" };

/** The user's monitors, grouped by website in the order they were added. */
export async function listMonitors(clerkUserId: string): Promise<MonitorView[]> {
  const rows = await getDb().monitor.findMany({
    where: { clerkUserId },
    orderBy: [{ createdAt: "asc" }, { strategy: "asc" }],
    select: { url: true, strategy: true, lastRunAt: true, lastStatus: true, lastErrorKind: true },
  });
  return rows.map((row) => ({
    url: row.url,
    strategy: row.strategy,
    lastRunAt: row.lastRunAt ? row.lastRunAt.toISOString() : null,
    lastStatus: row.lastStatus,
    lastErrorKind: row.lastErrorKind,
  }));
}

/**
 * Adds monitors for one website on the given devices. The site limit counts distinct websites,
 * so adding the other device to an already-monitored website is always allowed. `url` must
 * already be normalized by parseWebsiteUrl.
 */
export async function addMonitor(clerkUserId: string, url: string, strategies: Strategy[]): Promise<AddMonitorResult> {
  const db = getDb();
  const existing = await db.monitor.findMany({ where: { clerkUserId }, select: { url: true, strategy: true } });
  const sites = new Set(existing.map((row) => row.url));
  if (!sites.has(url) && sites.size >= MONITOR_SITE_LIMIT) return { ok: false, reason: "limit" };

  const missing = strategies.filter((strategy) => !existing.some((row) => row.url === url && row.strategy === strategy));
  if (missing.length === 0) return { ok: false, reason: "duplicate" };

  await db.monitor.createMany({
    data: missing.map((strategy) => ({ clerkUserId, url, strategy })),
    skipDuplicates: true,
  });

  // The check above and the insert aren't atomic, so two adds at once could both pass it.
  // Count again: if this new website pushed the account over the limit, take it back out.
  // When two adds race, both may roll back, which keeps the limit safe.
  if (!sites.has(url)) {
    const after = await db.monitor.findMany({ where: { clerkUserId }, distinct: ["url"], select: { url: true } });
    if (after.length > MONITOR_SITE_LIMIT) {
      await db.monitor.deleteMany({ where: { clerkUserId, url } });
      return { ok: false, reason: "limit" };
    }
  }
  return { ok: true };
}

/** Stops monitoring a website on every device. Someone else's or an unknown URL is a no-op. */
export async function removeMonitor(clerkUserId: string, url: string): Promise<void> {
  await getDb().monitor.deleteMany({ where: { clerkUserId, url } });
}

/** Monitors that are due, oldest check first (never-checked ones before all others). */
export async function listDueMonitors(now: Date, limit: number): Promise<DueMonitor[]> {
  const dueBefore = new Date(now.getTime() - MONITOR_DUE_AFTER_MS);
  return getDb().monitor.findMany({
    where: { OR: [{ lastRunAt: null }, { lastRunAt: { lt: dueBefore } }] },
    orderBy: [{ lastRunAt: { sort: "asc", nulls: "first" } }, { createdAt: "asc" }],
    take: limit,
    select: { id: true, clerkUserId: true, url: true, strategy: true },
  });
}

/**
 * Records the outcome of one scheduled check. Only the PageSpeed error kind is stored, never a
 * message. Returns false when the monitor no longer exists (removed, or its account deleted).
 */
export async function recordRun(
  monitor: Pick<DueMonitor, "id" | "clerkUserId">,
  outcome: { ok: true } | { ok: false; kind: PageSpeedErrorKind },
  at: Date,
): Promise<boolean> {
  const { count } = await getDb().monitor.updateMany({
    where: { id: monitor.id, clerkUserId: monitor.clerkUserId },
    data: outcome.ok
      ? { lastRunAt: at, lastStatus: "ok", lastErrorKind: null }
      : { lastRunAt: at, lastStatus: "failed", lastErrorKind: outcome.kind },
  });
  return count > 0;
}
