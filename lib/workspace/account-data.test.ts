import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];
const model = (name: string) => ({
  deleteMany: vi.fn(async () => {
    calls.push(name);
    return { count: 0 };
  }),
});
const db = {
  sharedReport: model("sharedReport"),
  monitor: model("monitor"),
  savedAnalysis: model("savedAnalysis"),
  project: model("project"),
};
vi.mock("./db", () => ({ getDb: () => db }));

const { deleteAccountData } = await import("./account-data");

const USER = "user_deleted";

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
});

describe("deleteAccountData", () => {
  it("deletes only that user's rows, share links first, and returns the counts", async () => {
    db.sharedReport.deleteMany.mockResolvedValueOnce({ count: 2 });
    db.monitor.deleteMany.mockResolvedValueOnce({ count: 1 });
    db.savedAnalysis.deleteMany.mockResolvedValueOnce({ count: 7 });
    db.project.deleteMany.mockResolvedValueOnce({ count: 1 });

    expect(await deleteAccountData(USER)).toEqual({ shares: 2, monitors: 1, analyses: 7, projects: 1 });
    for (const m of Object.values(db)) expect(m.deleteMany).toHaveBeenCalledWith({ where: { clerkUserId: USER } });
    expect(db.sharedReport.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(db.monitor.deleteMany.mock.invocationCallOrder[0]);
    expect(db.monitor.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(db.savedAnalysis.deleteMany.mock.invocationCallOrder[0]);
    expect(db.savedAnalysis.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(db.project.deleteMany.mock.invocationCallOrder[0]);
  });

  it("lets a failed delete propagate so the webhook can answer 500 and be retried", async () => {
    db.monitor.deleteMany.mockRejectedValueOnce(Object.assign(new Error("db down"), { code: "P1001" }));
    await expect(deleteAccountData(USER)).rejects.toMatchObject({ code: "P1001" });
    expect(db.savedAnalysis.deleteMany).not.toHaveBeenCalled();
  });
});
