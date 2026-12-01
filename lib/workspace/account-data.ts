import "server-only";

import { getDb } from "./db";

export type DeletedAccountData = { shares: number; monitors: number; analyses: number; projects: number };

/**
 * Deletes everything a deleted Clerk account owns. Public share links go first so the exposure
 * ends first, then monitors so the daily cron stops checking their sites; project websites
 * cascade with their projects. Single statements (no interactive transaction): a failure
 * part-way leaves the rest for the webhook's retry, and running it again is harmless.
 */
export async function deleteAccountData(clerkUserId: string): Promise<DeletedAccountData> {
  const db = getDb();
  const where = { clerkUserId };
  const shares = await db.sharedReport.deleteMany({ where });
  const monitors = await db.monitor.deleteMany({ where });
  const analyses = await db.savedAnalysis.deleteMany({ where });
  const projects = await db.project.deleteMany({ where });
  return { shares: shares.count, monitors: monitors.count, analyses: analyses.count, projects: projects.count };
}
