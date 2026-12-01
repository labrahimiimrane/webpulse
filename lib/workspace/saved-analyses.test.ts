import { beforeEach, describe, expect, it, vi } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-preview.json";
import { psiResponseSchema } from "@/lib/pagespeed/schema";
import { toHistorySnapshot } from "@/lib/report/history";

const db = {
  $executeRaw: vi.fn(),
  savedAnalysis: { createMany: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), deleteMany: vi.fn() },
};
vi.mock("./db", () => ({ getDb: () => db }));

const {
  ACCOUNT_HISTORY_LIMIT,
  MONITOR_RUNS_KEPT,
  clearAnalyses,
  deleteAnalysis,
  deleteMonitorRun,
  getAnalysis,
  isAnalysisId,
  listAnalyses,
  rowToEntry,
  saveAnalysis,
  trimMonitorAccount,
  trimMonitorHistory,
  trimMonitorRuns,
  trimToLimit,
} =
  await import("./saved-analyses");

const snapshot = toHistorySnapshot(psiResponseSchema.parse(fixture));
const FETCH = snapshot.lighthouseResult.fetchTime;
const ID = "00000000-0000-4000-8000-000000000001";
const USER = "user_abc";

function row(overrides: Record<string, unknown> = {}) {
  return { id: ID, url: "https://example.com/", strategy: "mobile" as const, analyzedAt: FETCH, savedAt: new Date("2026-11-30T10:00:00.000Z"), snapshot, ...overrides };
}

beforeEach(() => vi.clearAllMocks());

describe("rowToEntry", () => {
  it("rebuilds a valid row as a history entry", () => {
    const entry = rowToEntry(row());
    expect(entry).toMatchObject({ v: 1, id: ID, url: "https://example.com/", strategy: "mobile", analyzedAt: FETCH, savedAt: "2026-11-30T10:00:00.000Z" });
  });

  it("drops rows that fail validation", () => {
    expect(rowToEntry(row({ snapshot: { nope: true } }))).toBeNull();
    expect(rowToEntry(row({ analyzedAt: "2020-01-01T00:00:00.000Z" }))).toBeNull();
    expect(rowToEntry(row({ url: "javascript:alert(1)" }))).toBeNull();
  });
});

describe("isAnalysisId", () => {
  it("accepts only UUIDs", () => {
    expect(isAnalysisId(ID)).toBe(true);
    expect(isAnalysisId("1 OR 1=1")).toBe(false);
    expect(isAnalysisId(undefined)).toBe(false);
  });
});

describe("saveAnalysis", () => {
  it("inserts once (duplicates skipped) with a summary, then trims to the limit for that user", async () => {
    db.savedAnalysis.createMany.mockResolvedValue({ count: 1 });
    await saveAnalysis(USER, { url: "https://example.com/", strategy: "mobile", snapshot });

    const { data, skipDuplicates } = db.savedAnalysis.createMany.mock.calls[0][0];
    expect(skipDuplicates).toBe(true);
    expect(data[0]).toMatchObject({ clerkUserId: USER, url: "https://example.com/", strategy: "mobile", analyzedAt: FETCH });
    expect(JSON.stringify(data[0].summary).length).toBeLessThan(JSON.stringify(data[0].snapshot).length);
    expect(db.$executeRaw).toHaveBeenCalledTimes(1);
    expect(db.savedAnalysis.createMany.mock.invocationCallOrder[0]).toBeLessThan(db.$executeRaw.mock.invocationCallOrder[0]);
  });

  it("does not trim when the insert fails", async () => {
    db.savedAnalysis.createMany.mockRejectedValue(new Error("boom"));
    await expect(saveAnalysis(USER, { url: "https://example.com/", strategy: "mobile", snapshot })).rejects.toThrow("boom");
    expect(db.$executeRaw).not.toHaveBeenCalled();
  });
});

describe("saveAnalysis source", () => {
  it("defaults to manual and trims only manual rows", async () => {
    db.savedAnalysis.createMany.mockResolvedValue({ count: 1 });
    await saveAnalysis(USER, { url: "https://example.com/", strategy: "mobile", snapshot });
    expect(db.savedAnalysis.createMany.mock.calls[0][0].data[0].source).toBe("manual");
    expect(db.$executeRaw.mock.calls[0][0].sql).toContain(`"source" = 'manual'`);
  });

  it("saves a monitor run without trimming (the cron trims once the run is kept)", async () => {
    db.savedAnalysis.createMany.mockResolvedValue({ count: 1 });
    await saveAnalysis(USER, { url: "https://example.com/", strategy: "desktop", snapshot }, "monitor");
    expect(db.savedAnalysis.createMany.mock.calls[0][0].data[0].source).toBe("monitor");
    expect(db.$executeRaw).not.toHaveBeenCalled();
  });

  it("trimMonitorHistory trims that website and device's monitor runs only", async () => {
    await trimMonitorHistory(USER, "https://example.com/", "desktop");
    const trim = db.$executeRaw.mock.calls[0][0];
    expect(trim.sql).toContain(`"source" = 'monitor'`);
    expect(trim.sql).not.toContain(`'manual'`);
    expect(trim.values).toEqual([USER, "https://example.com/", "desktop", USER, "https://example.com/", "desktop", MONITOR_RUNS_KEPT]);
  });
});

describe("monitor account cap", () => {
  it("trims the site's runs, then the account's automatic runs to the overall cap, never manual rows", async () => {
    await trimMonitorHistory(USER, "https://example.com/", "mobile");
    expect(db.$executeRaw).toHaveBeenCalledTimes(2);
    expect(db.$executeRaw.mock.calls[0][0].sql).toContain(`"url" =`);
    const account = db.$executeRaw.mock.calls[1][0];
    expect(account.sql).toContain(`"source" = 'monitor'`);
    expect(account.sql).not.toContain(`'manual'`);
    expect(account.values).toEqual([USER, USER, MONITOR_RUNS_KEPT * 3 * 2]);
  });

  it("is parameterized", () => {
    expect(trimMonitorAccount("u'; DROP TABLE x; --").sql).not.toContain("DROP TABLE");
  });
});

describe("trimMonitorRuns", () => {
  it("binds every value as a parameter", () => {
    const query = trimMonitorRuns("u'; DROP TABLE x; --", "https://a.com/'--", "mobile");
    expect(query.sql).not.toContain("DROP TABLE");
    expect(query.sql).not.toContain("a.com");
  });
});

describe("trimToLimit", () => {
  it("is parameterized and scoped to one user, keeping the newest ACCOUNT_HISTORY_LIMIT", () => {
    const query = trimToLimit("user_x'; DROP TABLE x; --");
    expect(query.values).toEqual(["user_x'; DROP TABLE x; --", "user_x'; DROP TABLE x; --", ACCOUNT_HISTORY_LIMIT]);
    expect(query.sql).not.toContain("DROP TABLE");
    expect(query.sql).toMatch(/ORDER BY "savedAt" DESC, "id" DESC\s+LIMIT \?|LIMIT \$3/);
  });
});

describe("reads and deletes", () => {
  it("lists manual and monitor summaries newest first, scoped to the user, skipping invalid rows", async () => {
    const MON = "00000000-0000-4000-8000-000000000003";
    db.savedAnalysis.findMany.mockImplementation(async ({ where }: { where: { source: string } }) =>
      where.source === "manual"
        ? [
            { ...row({ source: "manual" }), summary: snapshot },
            { ...row({ id: "00000000-0000-4000-8000-000000000002", source: "manual" }), summary: { broken: true } },
          ]
        : [{ ...row({ id: MON, source: "monitor", savedAt: new Date("2026-11-30T11:00:00.000Z") }), summary: snapshot }],
    );
    const list = await listAnalyses(USER);
    expect(list.map((e) => [e.id, e.source])).toEqual([
      [MON, "monitor"],
      [ID, "manual"],
    ]);
    const queries = db.savedAnalysis.findMany.mock.calls.map((c) => c[0]);
    expect(queries.map((q) => q.where)).toEqual([
      { clerkUserId: USER, source: "manual" },
      { clerkUserId: USER, source: "monitor" },
    ]);
    expect(queries[0].take).toBe(ACCOUNT_HISTORY_LIMIT);
    expect(queries[1].take).toBe(MONITOR_RUNS_KEPT * 3 * 2);
    for (const q of queries) expect(q.select).not.toHaveProperty("snapshot");
  });

  it("gets one analysis only for its owner and never queries a non-UUID id", async () => {
    db.savedAnalysis.findFirst.mockResolvedValue(row());
    expect((await getAnalysis(USER, ID))?.id).toBe(ID);
    expect(db.savedAnalysis.findFirst.mock.calls[0][0].where).toEqual({ id: ID, clerkUserId: USER });

    db.savedAnalysis.findFirst.mockResolvedValue(null);
    expect(await getAnalysis(USER, ID)).toBeNull();

    db.savedAnalysis.findFirst.mockClear();
    expect(await getAnalysis(USER, "not-an-id")).toBeNull();
    expect(db.savedAnalysis.findFirst).not.toHaveBeenCalled();
  });

  it("deletes and clears only the user's rows", async () => {
    await deleteAnalysis(USER, ID);
    expect(db.savedAnalysis.deleteMany).toHaveBeenCalledWith({ where: { id: ID, clerkUserId: USER } });
    await deleteAnalysis(USER, "bad");
    expect(db.savedAnalysis.deleteMany).toHaveBeenCalledTimes(1);
    await clearAnalyses(USER);
    expect(db.savedAnalysis.deleteMany).toHaveBeenLastCalledWith({ where: { clerkUserId: USER } });
  });
});

describe("deleteMonitorRun", () => {
  it("deletes only that user's monitor run for the exact website, device and fetch time", async () => {
    await deleteMonitorRun(USER, "https://a.com/", "mobile", FETCH);
    expect(db.savedAnalysis.deleteMany).toHaveBeenCalledWith({
      where: { clerkUserId: USER, url: "https://a.com/", strategy: "mobile", analyzedAt: FETCH, source: "monitor" },
    });
  });
});
