import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
vi.mock("@clerk/nextjs/server", () => ({ auth: () => auth() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const repo = { createProject: vi.fn(), renameProject: vi.fn(), deleteProject: vi.fn(), addSite: vi.fn(), removeSite: vi.fn() };
vi.mock("@/lib/workspace/projects", () => repo);

const { addProjectSite, createProject, deleteProject, removeProjectSite, renameProject } = await import("./actions");

const IDLE = { status: "idle" } as const;
const P = "00000000-0000-4000-8000-0000000000aa";
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  auth.mockResolvedValue({ userId: "user_1" });
});

describe("createProject", () => {
  it("creates a trimmed project for the session user, ignoring any posted user id", async () => {
    repo.createProject.mockResolvedValue({ ok: true, id: P });
    expect(await createProject(IDLE, form({ name: "  Acme  ", clerkUserId: "user_evil" }))).toEqual({ status: "done" });
    expect(repo.createProject).toHaveBeenCalledWith("user_1", "Acme");
  });

  it("returns name field errors without touching the database", async () => {
    expect(await createProject(IDLE, form({ name: " " }))).toEqual({ status: "error", field: "name", message: "Enter a project name." });
    expect(await createProject(IDLE, form({ name: "x".repeat(61) }))).toMatchObject({ field: "name", message: "Keep the name to 60 characters or fewer." });
    expect(repo.createProject).not.toHaveBeenCalled();
  });

  it("explains the project limit on the name field", async () => {
    repo.createProject.mockResolvedValue({ ok: false, reason: "limit" });
    expect(await createProject(IDLE, form({ name: "Sixth" }))).toEqual({
      status: "error",
      field: "name",
      message: "You can have up to 5 projects. Delete one to add another.",
    });
  });

  it("refuses when signed out and logs only a code on failure", async () => {
    auth.mockResolvedValue({ userId: null });
    expect(await createProject(IDLE, form({ name: "Acme" }))).toMatchObject({ status: "error" });
    expect(repo.createProject).not.toHaveBeenCalled();

    auth.mockResolvedValue({ userId: "user_1" });
    repo.createProject.mockRejectedValue(Object.assign(new Error("postgres://secret"), { code: "P1001" }));
    expect(await createProject(IDLE, form({ name: "Acme" }))).toEqual({ status: "error", message: "Something went wrong. Try again." });
    const logged = vi.mocked(console.error).mock.calls.flat().join(" ");
    expect(logged).toContain("P1001");
    expect(logged).not.toContain("postgres://");
  });
});

describe("renameProject", () => {
  it("renames the user's project and reports a missing one", async () => {
    repo.renameProject.mockResolvedValue(true);
    expect(await renameProject(P, IDLE, form({ name: "New" }))).toEqual({ status: "done" });
    expect(repo.renameProject).toHaveBeenCalledWith("user_1", P, "New");
    repo.renameProject.mockResolvedValue(false);
    expect(await renameProject(P, IDLE, form({ name: "New" }))).toEqual({ status: "error", message: "This project isn't in your account." });
  });

  it("never queries a malformed id", async () => {
    expect(await renameProject("../x", IDLE, form({ name: "New" }))).toMatchObject({ status: "error" });
    expect(repo.renameProject).not.toHaveBeenCalled();
  });
});

describe("deleteProject", () => {
  it("deletes for the session user only, and refuses bad ids or signed-out calls", async () => {
    expect(await deleteProject(P)).toEqual({ ok: true });
    expect(repo.deleteProject).toHaveBeenCalledWith("user_1", P);
    expect(await deleteProject("nope")).toEqual({ ok: false });
    auth.mockResolvedValue({ userId: null });
    expect(await deleteProject(P)).toEqual({ ok: false });
    expect(repo.deleteProject).toHaveBeenCalledTimes(1);
  });
});

describe("addProjectSite", () => {
  it("adds a normalized website", async () => {
    repo.addSite.mockResolvedValue({ ok: true });
    expect(await addProjectSite(P, IDLE, form({ url: "Example.com" }))).toEqual({ status: "done" });
    expect(repo.addSite).toHaveBeenCalledWith("user_1", P, "https://example.com/");
  });

  it("maps invalid URLs, duplicates, the limit and missing projects", async () => {
    expect(await addProjectSite(P, IDLE, form({ url: "localhost" }))).toMatchObject({ status: "error", field: "url" });
    repo.addSite.mockResolvedValueOnce({ ok: false, reason: "duplicate" });
    expect(await addProjectSite(P, IDLE, form({ url: "a.com" }))).toMatchObject({ field: "url", message: "This website is already in the project." });
    repo.addSite.mockResolvedValueOnce({ ok: false, reason: "limit" });
    expect(await addProjectSite(P, IDLE, form({ url: "a.com" }))).toMatchObject({
      field: "url",
      message: "A project can hold up to 10 websites. Remove one to add another.",
    });
    repo.addSite.mockResolvedValueOnce({ ok: false, reason: "missing" });
    expect(await addProjectSite(P, IDLE, form({ url: "a.com" }))).toEqual({ status: "error", message: "This project isn't in your account." });
  });
});

describe("removeProjectSite", () => {
  it("removes a normalized website for the session user and ignores invalid input", async () => {
    expect(await removeProjectSite(P, "a.com")).toEqual({ ok: true });
    expect(repo.removeSite).toHaveBeenCalledWith("user_1", P, "https://a.com/");
    expect(await removeProjectSite(P, "javascript:alert(1)")).toEqual({ ok: true });
    expect(await removeProjectSite("bad", "a.com")).toEqual({ ok: false });
    expect(repo.removeSite).toHaveBeenCalledTimes(1);
  });
});
