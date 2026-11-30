"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { parseWebsiteUrl } from "@/lib/website-url";
import { isProjectId, parseProjectName, PROJECT_MESSAGES } from "@/lib/workspace/project-view";
import { addSite, createProject as createProjectRow, deleteProject as deleteProjectRow, removeSite, renameProject as renameProjectRow } from "@/lib/workspace/projects";

// Projects for the signed-in user. The user always comes from the Clerk session, never from
// the form; ids and text from the browser are validated here. Errors are logged with a code only.

export type ProjectFormState =
  | { status: "idle" }
  | { status: "done" }
  | { status: "error"; field?: "name" | "url"; message: string };

function fail(error: unknown): ProjectFormState {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
  console.error(`Project change failed (code: ${code}).`);
  return { status: "error", message: PROJECT_MESSAGES.unexpected };
}

async function sessionUser(): Promise<string | null> {
  const { userId } = await auth();
  return userId ?? null;
}

export async function createProject(_previous: ProjectFormState, formData: FormData): Promise<ProjectFormState> {
  try {
    const userId = await sessionUser();
    if (!userId) return { status: "error", message: PROJECT_MESSAGES.missing };
    const name = parseProjectName(formData.get("name"));
    if (!name.ok) return { status: "error", field: "name", message: name.message };
    const result = await createProjectRow(userId, name.name);
    if (!result.ok) return { status: "error", field: "name", message: PROJECT_MESSAGES.projectLimit };
    revalidatePath("/projects");
    return { status: "done" };
  } catch (error) {
    return fail(error);
  }
}

export async function renameProject(projectId: string, _previous: ProjectFormState, formData: FormData): Promise<ProjectFormState> {
  try {
    const userId = await sessionUser();
    if (!userId || !isProjectId(projectId)) return { status: "error", message: PROJECT_MESSAGES.missing };
    const name = parseProjectName(formData.get("name"));
    if (!name.ok) return { status: "error", field: "name", message: name.message };
    if (!(await renameProjectRow(userId, projectId, name.name))) return { status: "error", message: PROJECT_MESSAGES.missing };
    revalidatePath("/projects");
    revalidatePath(`/projects/${projectId}`);
    return { status: "done" };
  } catch (error) {
    return fail(error);
  }
}

/** Deletes the project and its website list. Saved analyses and monitors are not touched. */
export async function deleteProject(projectId: string): Promise<{ ok: boolean }> {
  try {
    const userId = await sessionUser();
    if (!userId || !isProjectId(projectId)) return { ok: false };
    await deleteProjectRow(userId, projectId);
    revalidatePath("/projects");
    return { ok: true };
  } catch (error) {
    fail(error);
    return { ok: false };
  }
}

export async function addProjectSite(projectId: string, _previous: ProjectFormState, formData: FormData): Promise<ProjectFormState> {
  try {
    const userId = await sessionUser();
    if (!userId || !isProjectId(projectId)) return { status: "error", message: PROJECT_MESSAGES.missing };
    const raw = formData.get("url");
    const parsed = parseWebsiteUrl(typeof raw === "string" ? raw : "");
    if (!parsed.ok) return { status: "error", field: "url", message: parsed.error };
    const result = await addSite(userId, projectId, parsed.url);
    if (!result.ok) {
      if (result.reason === "missing") return { status: "error", message: PROJECT_MESSAGES.missing };
      return {
        status: "error",
        field: "url",
        message: result.reason === "duplicate" ? PROJECT_MESSAGES.siteDuplicate : PROJECT_MESSAGES.siteLimit,
      };
    }
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/projects");
    return { status: "done" };
  } catch (error) {
    return fail(error);
  }
}

/** Removes a website from one project only. Unknown, invalid or someone else's input is a no-op. */
export async function removeProjectSite(projectId: string, url: string): Promise<{ ok: boolean }> {
  try {
    const userId = await sessionUser();
    if (!userId || !isProjectId(projectId) || typeof url !== "string") return { ok: false };
    const parsed = parseWebsiteUrl(url);
    if (!parsed.ok) return { ok: true };
    await removeSite(userId, projectId, parsed.url);
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/projects");
    return { ok: true };
  } catch (error) {
    fail(error);
    return { ok: false };
  }
}
