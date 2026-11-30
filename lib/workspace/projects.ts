import "server-only";

import { getDb } from "./db";
import { isProjectId, PROJECT_LIMIT, PROJECT_SITE_LIMIT } from "./project-view";

export type ProjectSummary = { id: string; name: string; siteCount: number };
export type ProjectDetail = { id: string; name: string; sites: string[] };

export type CreateProjectResult = { ok: true; id: string } | { ok: false; reason: "limit" };
export type AddSiteResult = { ok: true } | { ok: false; reason: "missing" | "duplicate" | "limit" };

/** The user's projects, oldest first, with how many websites each holds. */
export async function listProjects(clerkUserId: string): Promise<ProjectSummary[]> {
  const rows = await getDb().project.findMany({
    where: { clerkUserId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, name: true, _count: { select: { sites: true } } },
  });
  return rows.map((row) => ({ id: row.id, name: row.name, siteCount: row._count.sites }));
}

/** One project the user owns, with its websites in the order they were added; null otherwise. */
export async function getProject(clerkUserId: string, id: string): Promise<ProjectDetail | null> {
  if (!isProjectId(id)) return null;
  const row = await getDb().project.findFirst({
    where: { id, clerkUserId },
    select: { id: true, name: true, sites: { orderBy: [{ addedAt: "asc" }, { id: "asc" }], select: { url: true } } },
  });
  return row ? { id: row.id, name: row.name, sites: row.sites.map((site) => site.url) } : null;
}

/**
 * Creates a project unless the account is at PROJECT_LIMIT. The count is checked again after
 * the insert, and the new project removed, because two creates at once could both pass the
 * first check. `name` must already be validated by parseProjectName.
 */
export async function createProject(clerkUserId: string, name: string): Promise<CreateProjectResult> {
  const db = getDb();
  if ((await db.project.count({ where: { clerkUserId } })) >= PROJECT_LIMIT) return { ok: false, reason: "limit" };
  const created = await db.project.create({ data: { clerkUserId, name }, select: { id: true } });
  if ((await db.project.count({ where: { clerkUserId } })) > PROJECT_LIMIT) {
    await db.project.deleteMany({ where: { id: created.id, clerkUserId } });
    return { ok: false, reason: "limit" };
  }
  return { ok: true, id: created.id };
}

/** Renames a project the user owns. Returns false when it isn't theirs (or doesn't exist). */
export async function renameProject(clerkUserId: string, id: string, name: string): Promise<boolean> {
  if (!isProjectId(id)) return false;
  const { count } = await getDb().project.updateMany({ where: { id, clerkUserId }, data: { name } });
  return count > 0;
}

/** Deletes a project the user owns; its website rows go with it (cascade). Analyses and monitors stay. */
export async function deleteProject(clerkUserId: string, id: string): Promise<void> {
  if (!isProjectId(id)) return;
  await getDb().project.deleteMany({ where: { id, clerkUserId } });
}

async function ownsProject(clerkUserId: string, projectId: string): Promise<boolean> {
  if (!isProjectId(projectId)) return false;
  return (await getDb().project.count({ where: { id: projectId, clerkUserId } })) > 0;
}

/**
 * Adds a website (already normalized by parseWebsiteUrl) to a project the user owns. The
 * PROJECT_SITE_LIMIT is checked again after the insert, with the same rollback as projects.
 */
export async function addSite(clerkUserId: string, projectId: string, url: string): Promise<AddSiteResult> {
  if (!(await ownsProject(clerkUserId, projectId))) return { ok: false, reason: "missing" };
  const db = getDb();
  const existing = await db.projectSite.findMany({ where: { projectId }, select: { url: true } });
  if (existing.some((site) => site.url === url)) return { ok: false, reason: "duplicate" };
  if (existing.length >= PROJECT_SITE_LIMIT) return { ok: false, reason: "limit" };

  const { count } = await db.projectSite.createMany({ data: [{ projectId, url }], skipDuplicates: true });
  if (count === 0) return { ok: false, reason: "duplicate" };
  if ((await db.projectSite.count({ where: { projectId } })) > PROJECT_SITE_LIMIT) {
    await db.projectSite.deleteMany({ where: { projectId, url } });
    return { ok: false, reason: "limit" };
  }
  return { ok: true };
}

/** Removes a website from a project the user owns. Anything else is a no-op. */
export async function removeSite(clerkUserId: string, projectId: string, url: string): Promise<void> {
  if (!(await ownsProject(clerkUserId, projectId))) return;
  await getDb().projectSite.deleteMany({ where: { projectId, url, project: { clerkUserId } } });
}
