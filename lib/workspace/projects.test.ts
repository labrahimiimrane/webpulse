import { beforeEach, describe, expect, it, vi } from "vitest";

const db = {
  project: { findMany: vi.fn(), findFirst: vi.fn(), count: vi.fn(), create: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
  projectSite: { findMany: vi.fn(), createMany: vi.fn(), count: vi.fn(), deleteMany: vi.fn() },
};
vi.mock("./db", () => ({ getDb: () => db }));

const { addSite, createProject, deleteProject, getProject, listProjects, removeSite, renameProject } = await import("./projects");

const USER = "user_abc";
const P = "00000000-0000-4000-8000-0000000000aa";
const URL_A = "https://a.com/";

beforeEach(() => vi.resetAllMocks());

describe("listProjects and getProject", () => {
  it("lists only the user's projects with site counts", async () => {
    db.project.findMany.mockResolvedValue([{ id: P, name: "Acme", _count: { sites: 2 } }]);
    expect(await listProjects(USER)).toEqual([{ id: P, name: "Acme", siteCount: 2 }]);
    expect(db.project.findMany.mock.calls[0][0].where).toEqual({ clerkUserId: USER });
  });

  it("gets a project only for its owner, and never queries a non-UUID id", async () => {
    db.project.findFirst.mockResolvedValue({ id: P, name: "Acme", sites: [{ url: URL_A }] });
    expect(await getProject(USER, P)).toEqual({ id: P, name: "Acme", sites: [URL_A] });
    expect(db.project.findFirst.mock.calls[0][0].where).toEqual({ id: P, clerkUserId: USER });

    db.project.findFirst.mockResolvedValue(null);
    expect(await getProject(USER, P)).toBeNull();

    db.project.findFirst.mockClear();
    expect(await getProject(USER, "1; drop")).toBeNull();
    expect(db.project.findFirst).not.toHaveBeenCalled();
  });
});

describe("createProject", () => {
  it("creates a project for the user under the limit", async () => {
    db.project.count.mockResolvedValueOnce(2).mockResolvedValueOnce(3);
    db.project.create.mockResolvedValue({ id: P });
    expect(await createProject(USER, "Acme")).toEqual({ ok: true, id: P });
    expect(db.project.create.mock.calls[0][0].data).toEqual({ clerkUserId: USER, name: "Acme" });
    expect(db.project.count.mock.calls[0][0]).toEqual({ where: { clerkUserId: USER } });
  });

  it("refuses at the limit without inserting", async () => {
    db.project.count.mockResolvedValueOnce(5);
    expect(await createProject(USER, "Acme")).toEqual({ ok: false, reason: "limit" });
    expect(db.project.create).not.toHaveBeenCalled();
  });

  it("rolls back when a concurrent create pushed the account past the limit", async () => {
    db.project.count.mockResolvedValueOnce(4).mockResolvedValueOnce(6);
    db.project.create.mockResolvedValue({ id: P });
    expect(await createProject(USER, "Acme")).toEqual({ ok: false, reason: "limit" });
    expect(db.project.deleteMany).toHaveBeenCalledWith({ where: { id: P, clerkUserId: USER } });
  });
});

describe("renameProject and deleteProject", () => {
  it("renames only the user's project", async () => {
    db.project.updateMany.mockResolvedValue({ count: 1 });
    expect(await renameProject(USER, P, "New")).toBe(true);
    expect(db.project.updateMany).toHaveBeenCalledWith({ where: { id: P, clerkUserId: USER }, data: { name: "New" } });
    db.project.updateMany.mockResolvedValue({ count: 0 });
    expect(await renameProject(USER, P, "New")).toBe(false);
    expect(await renameProject(USER, "nope", "New")).toBe(false);
  });

  it("deletes only the user's project (sites cascade in the database)", async () => {
    await deleteProject(USER, P);
    expect(db.project.deleteMany).toHaveBeenCalledWith({ where: { id: P, clerkUserId: USER } });
    await deleteProject(USER, "nope");
    expect(db.project.deleteMany).toHaveBeenCalledTimes(1);
  });
});

describe("addSite", () => {
  it("refuses a project the user doesn't own", async () => {
    db.project.count.mockResolvedValue(0);
    expect(await addSite(USER, P, URL_A)).toEqual({ ok: false, reason: "missing" });
    expect(db.project.count.mock.calls[0][0]).toEqual({ where: { id: P, clerkUserId: USER } });
    expect(db.projectSite.createMany).not.toHaveBeenCalled();
  });

  it("adds a website to an owned project", async () => {
    db.project.count.mockResolvedValue(1);
    db.projectSite.findMany.mockResolvedValue([]);
    db.projectSite.createMany.mockResolvedValue({ count: 1 });
    db.projectSite.count.mockResolvedValue(1);
    expect(await addSite(USER, P, URL_A)).toEqual({ ok: true });
    expect(db.projectSite.createMany.mock.calls[0][0]).toEqual({ data: [{ projectId: P, url: URL_A }], skipDuplicates: true });
  });

  it("reports duplicates and the limit", async () => {
    db.project.count.mockResolvedValue(1);
    db.projectSite.findMany.mockResolvedValueOnce([{ url: URL_A }]);
    expect(await addSite(USER, P, URL_A)).toEqual({ ok: false, reason: "duplicate" });
    db.projectSite.findMany.mockResolvedValueOnce(Array.from({ length: 10 }, (_, i) => ({ url: `https://${i}.com/` })));
    expect(await addSite(USER, P, URL_A)).toEqual({ ok: false, reason: "limit" });
    expect(db.projectSite.createMany).not.toHaveBeenCalled();
  });

  it("rolls back when a concurrent add pushed the project past the limit", async () => {
    db.project.count.mockResolvedValue(1);
    db.projectSite.findMany.mockResolvedValue(Array.from({ length: 9 }, (_, i) => ({ url: `https://${i}.com/` })));
    db.projectSite.createMany.mockResolvedValue({ count: 1 });
    db.projectSite.count.mockResolvedValue(11);
    expect(await addSite(USER, P, URL_A)).toEqual({ ok: false, reason: "limit" });
    expect(db.projectSite.deleteMany).toHaveBeenCalledWith({ where: { projectId: P, url: URL_A } });
  });
});

describe("removeSite", () => {
  it("removes only through a project the user owns", async () => {
    db.project.count.mockResolvedValue(1);
    await removeSite(USER, P, URL_A);
    expect(db.projectSite.deleteMany).toHaveBeenCalledWith({ where: { projectId: P, url: URL_A, project: { clerkUserId: USER } } });
    db.project.count.mockResolvedValue(0);
    db.projectSite.deleteMany.mockClear();
    await removeSite(USER, P, URL_A);
    expect(db.projectSite.deleteMany).not.toHaveBeenCalled();
  });
});
