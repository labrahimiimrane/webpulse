import { beforeEach, describe, expect, it, vi } from "vitest";

const db = { sharedReport: { deleteMany: vi.fn(), count: vi.fn(), create: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() } };
vi.mock("./db", () => ({ getDb: () => db }));
const getAnalysis = vi.fn();
vi.mock("./saved-analyses", () => ({
  getAnalysis: (...args: unknown[]) => getAnalysis(...args),
  isAnalysisId: (id: unknown) => typeof id === "string" && /^[0-9a-f-]{36}$/.test(id),
}));

const { createShare, getActiveShare, listShares, newShareToken, revokeShare } = await import("./shares");
const { isShareToken, SHARE_DAYS } = await import("./share-view");

const USER = "user_abc";
const A = "00000000-0000-4000-8000-0000000000a1";
const NOW = new Date("2026-11-30T12:00:00.000Z");
const TOKEN = "T".repeat(43);
const SNAPSHOT = { id: "x", lighthouseResult: { fetchTime: "2026-11-29T10:00:00.000Z" } };
const ENTRY = { v: 1, id: A, url: "https://a.com/", strategy: "mobile", analyzedAt: "2026-11-29T10:00:00.000Z", savedAt: "", snapshot: SNAPSHOT };

beforeEach(() => vi.resetAllMocks());

describe("newShareToken", () => {
  it("makes 43-character base64url tokens that differ each time", () => {
    const tokens = new Set(Array.from({ length: 50 }, () => newShareToken()));
    expect(tokens.size).toBe(50);
    for (const token of tokens) expect(isShareToken(token)).toBe(true);
  });
});

describe("createShare", () => {
  it("copies the owner's saved analysis into a link that expires in 30 days", async () => {
    getAnalysis.mockResolvedValue(ENTRY);
    db.sharedReport.count.mockResolvedValueOnce(3).mockResolvedValueOnce(4);
    db.sharedReport.create.mockResolvedValue({ id: "s1" });
    const result = await createShare(USER, A, { now: NOW, token: TOKEN });

    expect(getAnalysis).toHaveBeenCalledWith(USER, A);
    const expires = new Date(NOW.getTime() + SHARE_DAYS * 86_400_000).toISOString();
    expect(result).toEqual({ ok: true, path: `/shared/${TOKEN}`, expiresAt: expires });
    expect(db.sharedReport.create.mock.calls[0][0].data).toEqual({
      token: TOKEN,
      clerkUserId: USER,
      url: "https://a.com/",
      strategy: "mobile",
      analyzedAt: "2026-11-29T10:00:00.000Z",
      snapshot: SNAPSHOT,
      createdAt: NOW,
      expiresAt: new Date(expires),
    });
  });

  it("cleans up only the user's expired links and counts only active ones", async () => {
    getAnalysis.mockResolvedValue(ENTRY);
    db.sharedReport.count.mockResolvedValue(0);
    db.sharedReport.create.mockResolvedValue({ id: "s1" });
    await createShare(USER, A, { now: NOW, token: TOKEN });
    expect(db.sharedReport.deleteMany.mock.calls[0][0]).toEqual({ where: { clerkUserId: USER, expiresAt: { lte: NOW } } });
    expect(db.sharedReport.count.mock.calls[0][0]).toEqual({ where: { clerkUserId: USER, expiresAt: { gt: NOW } } });
  });

  it("refuses an analysis that isn't the user's, or a malformed id, without creating", async () => {
    getAnalysis.mockResolvedValue(null);
    expect(await createShare(USER, A, { now: NOW, token: TOKEN })).toEqual({ ok: false, reason: "missing" });
    expect(await createShare(USER, "nope", { now: NOW, token: TOKEN })).toEqual({ ok: false, reason: "missing" });
    expect(getAnalysis).toHaveBeenCalledTimes(1);
    expect(db.sharedReport.create).not.toHaveBeenCalled();
  });

  it("refuses at the limit", async () => {
    getAnalysis.mockResolvedValue(ENTRY);
    db.sharedReport.count.mockResolvedValueOnce(20);
    expect(await createShare(USER, A, { now: NOW, token: TOKEN })).toEqual({ ok: false, reason: "limit" });
    expect(db.sharedReport.create).not.toHaveBeenCalled();
  });

  it("rolls back when a concurrent create pushed the user past the limit", async () => {
    getAnalysis.mockResolvedValue(ENTRY);
    db.sharedReport.count.mockResolvedValueOnce(19).mockResolvedValueOnce(21);
    db.sharedReport.create.mockResolvedValue({ id: "s1" });
    expect(await createShare(USER, A, { now: NOW, token: TOKEN })).toEqual({ ok: false, reason: "limit" });
    expect(db.sharedReport.deleteMany).toHaveBeenLastCalledWith({ where: { id: "s1", clerkUserId: USER } });
  });
});

describe("getActiveShare", () => {
  it("looks up only unexpired links and never returns the owner", async () => {
    db.sharedReport.findFirst.mockResolvedValue({
      url: "https://a.com/",
      strategy: "mobile",
      analyzedAt: "x",
      snapshot: SNAPSHOT,
      expiresAt: new Date("2026-12-30T12:00:00.000Z"),
    });
    const share = await getActiveShare(TOKEN, NOW);
    const query = db.sharedReport.findFirst.mock.calls[0][0];
    expect(query.where).toEqual({ token: TOKEN, expiresAt: { gt: NOW } });
    expect(query.select).not.toHaveProperty("clerkUserId");
    expect(share).toMatchObject({ url: "https://a.com/", expiresAt: "2026-12-30T12:00:00.000Z" });
  });

  it.each(["", "short", "T".repeat(44), "T".repeat(42) + "/", "../" + "T".repeat(40)])("rejects %j without a query", async (token) => {
    expect(await getActiveShare(token, NOW)).toBeNull();
    expect(db.sharedReport.findFirst).not.toHaveBeenCalled();
  });
});

describe("listShares and revokeShare", () => {
  it("lists only the user's active links without snapshots", async () => {
    db.sharedReport.findMany.mockResolvedValue([
      { id: "s1", token: TOKEN, url: "https://a.com/", strategy: "mobile", analyzedAt: "x", createdAt: NOW, expiresAt: NOW },
    ]);
    const list = await listShares(USER, NOW);
    const query = db.sharedReport.findMany.mock.calls[0][0];
    expect(query.where).toEqual({ clerkUserId: USER, expiresAt: { gt: NOW } });
    expect(query.select).not.toHaveProperty("snapshot");
    expect(list[0]).toMatchObject({ id: "s1", path: `/shared/${TOKEN}` });
  });

  it("revokes only the user's link and ignores malformed ids", async () => {
    await revokeShare(USER, A);
    expect(db.sharedReport.deleteMany).toHaveBeenCalledWith({ where: { id: A, clerkUserId: USER } });
    await revokeShare(USER, "nope");
    expect(db.sharedReport.deleteMany).toHaveBeenCalledTimes(1);
  });
});
