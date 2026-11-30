import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
vi.mock("@clerk/nextjs/server", () => ({ auth: () => auth() }));

const repo = {
  listAnalyses: vi.fn(),
  getAnalysis: vi.fn(),
  deleteAnalysis: vi.fn(),
  clearAnalyses: vi.fn(),
  isAnalysisId: (id: unknown) => typeof id === "string" && /^[0-9a-f-]{36}$/.test(id),
};
vi.mock("@/lib/workspace/saved-analyses", () => repo);

const { clearAccountHistory, deleteAccountHistoryEntry, getAccountHistoryEntry, listAccountHistory } = await import("./actions");

const ID = "00000000-0000-4000-8000-000000000001";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("account history actions", () => {
  it("answers unavailable when signed out and never touches the database", async () => {
    auth.mockResolvedValue({ userId: null });
    expect(await listAccountHistory()).toEqual({ ok: false });
    expect(await getAccountHistoryEntry(ID)).toEqual({ ok: false });
    expect(await deleteAccountHistoryEntry(ID)).toEqual({ ok: false });
    expect(await clearAccountHistory()).toEqual({ ok: false });
    for (const fn of [repo.listAnalyses, repo.getAnalysis, repo.deleteAnalysis, repo.clearAnalyses]) {
      expect(fn).not.toHaveBeenCalled();
    }
  });

  it("scopes every call to the session user", async () => {
    auth.mockResolvedValue({ userId: "user_1" });
    repo.listAnalyses.mockResolvedValue([]);
    repo.getAnalysis.mockResolvedValue(null);
    await listAccountHistory();
    await getAccountHistoryEntry(ID);
    await deleteAccountHistoryEntry(ID);
    await clearAccountHistory();
    expect(repo.listAnalyses).toHaveBeenCalledWith("user_1");
    expect(repo.getAnalysis).toHaveBeenCalledWith("user_1", ID);
    expect(repo.deleteAnalysis).toHaveBeenCalledWith("user_1", ID);
    expect(repo.clearAnalyses).toHaveBeenCalledWith("user_1");
  });

  it("treats a malformed id as missing without a query", async () => {
    auth.mockResolvedValue({ userId: "user_1" });
    expect(await getAccountHistoryEntry("../etc")).toEqual({ ok: true, value: null });
    expect(repo.getAnalysis).not.toHaveBeenCalled();
  });

  it("turns a database failure into unavailable and logs no details", async () => {
    auth.mockResolvedValue({ userId: "user_1" });
    repo.listAnalyses.mockRejectedValue(Object.assign(new Error("connect to postgres://secret failed"), { code: "P1001" }));
    expect(await listAccountHistory()).toEqual({ ok: false });
    const logged = vi.mocked(console.error).mock.calls.flat().join(" ");
    expect(logged).toContain("P1001");
    expect(logged).not.toContain("postgres://");
    expect(logged).not.toContain("user_1");
  });
});

describe("account history actions when the session check fails", () => {
  it("answers unavailable, logs only the code and never touches the database", async () => {
    auth.mockRejectedValue(Object.assign(new Error("clerk handshake for user_9 failed"), { code: "clerk_err" }));
    expect(await listAccountHistory()).toEqual({ ok: false });
    expect(await getAccountHistoryEntry(ID)).toEqual({ ok: false });
    expect(await deleteAccountHistoryEntry(ID)).toEqual({ ok: false });
    expect(await clearAccountHistory()).toEqual({ ok: false });
    for (const fn of [repo.listAnalyses, repo.getAnalysis, repo.deleteAnalysis, repo.clearAnalyses]) {
      expect(fn).not.toHaveBeenCalled();
    }
    const logged = vi.mocked(console.error).mock.calls.flat().join(" ");
    expect(logged).toContain("clerk_err");
    expect(logged).not.toContain("user_9");
  });
});
