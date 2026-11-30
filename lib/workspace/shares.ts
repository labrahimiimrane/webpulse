import "server-only";

import { randomBytes } from "node:crypto";
import type { Strategy } from "@/lib/website-url";
import { getDb } from "./db";
import type { Prisma } from "./generated/client";
import { getAnalysis, isAnalysisId } from "./saved-analyses";
import { isShareToken, SHARE_DAYS, SHARE_LIMIT, sharePath } from "./share-view";

const DAY_MS = 24 * 60 * 60 * 1000;

/** 32 random bytes as base64url (43 characters): the capability in /shared/<token>. */
export function newShareToken(): string {
  return randomBytes(32).toString("base64url");
}

export type CreateShareResult =
  | { ok: true; path: string; expiresAt: string }
  | { ok: false; reason: "missing" | "limit" };

export type ShareListItem = {
  id: string;
  path: string;
  url: string;
  strategy: Strategy;
  analyzedAt: string;
  createdAt: string;
  expiresAt: string;
};

export type ActiveShare = { url: string; strategy: Strategy; analyzedAt: string; snapshot: unknown; expiresAt: string };

/**
 * Shares one of the user's saved analyses. The snapshot is loaded with the owner-scoped
 * getAnalysis and copied into the link, so the browser never supplies report data and the link
 * doesn't depend on History. The user's expired links are cleaned up first. The SHARE_LIMIT is
 * checked again after the insert and the new link removed if a concurrent create went over.
 */
export async function createShare(
  clerkUserId: string,
  analysisId: string,
  deps: { now: Date; token?: string } = { now: new Date() },
): Promise<CreateShareResult> {
  if (!isAnalysisId(analysisId)) return { ok: false, reason: "missing" };
  const entry = await getAnalysis(clerkUserId, analysisId);
  if (!entry) return { ok: false, reason: "missing" };

  const db = getDb();
  const { now } = deps;
  await db.sharedReport.deleteMany({ where: { clerkUserId, expiresAt: { lte: now } } });
  const active = { clerkUserId, expiresAt: { gt: now } };
  if ((await db.sharedReport.count({ where: active })) >= SHARE_LIMIT) return { ok: false, reason: "limit" };

  const token = deps.token ?? newShareToken();
  const expiresAt = new Date(now.getTime() + SHARE_DAYS * DAY_MS);
  const created = await db.sharedReport.create({
    data: {
      token,
      clerkUserId,
      url: entry.url,
      strategy: entry.strategy,
      analyzedAt: entry.analyzedAt,
      snapshot: entry.snapshot as Prisma.InputJsonValue,
      createdAt: now,
      expiresAt,
    },
    select: { id: true },
  });
  if ((await db.sharedReport.count({ where: active })) > SHARE_LIMIT) {
    await db.sharedReport.deleteMany({ where: { id: created.id, clerkUserId } });
    return { ok: false, reason: "limit" };
  }
  return { ok: true, path: sharePath(token), expiresAt: expiresAt.toISOString() };
}

/** Public lookup for /shared/<token>: an unexpired link, or null. Never returns the owner. */
export async function getActiveShare(token: string, now: Date): Promise<ActiveShare | null> {
  if (!isShareToken(token)) return null;
  const row = await getDb().sharedReport.findFirst({
    where: { token, expiresAt: { gt: now } },
    select: { url: true, strategy: true, analyzedAt: true, snapshot: true, expiresAt: true },
  });
  return row ? { ...row, expiresAt: row.expiresAt.toISOString() } : null;
}

/** The user's active links, newest first, without snapshots. */
export async function listShares(clerkUserId: string, now: Date): Promise<ShareListItem[]> {
  const rows = await getDb().sharedReport.findMany({
    where: { clerkUserId, expiresAt: { gt: now } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: SHARE_LIMIT,
    select: { id: true, token: true, url: true, strategy: true, analyzedAt: true, createdAt: true, expiresAt: true },
  });
  return rows.map((row) => ({
    id: row.id,
    path: sharePath(row.token),
    url: row.url,
    strategy: row.strategy,
    analyzedAt: row.analyzedAt,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
  }));
}

/** Revokes (deletes) one of the user's links. Someone else's or an unknown id is a no-op. */
export async function revokeShare(clerkUserId: string, id: string): Promise<void> {
  if (!isAnalysisId(id)) return;
  await getDb().sharedReport.deleteMany({ where: { id, clerkUserId } });
}
