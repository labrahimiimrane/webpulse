import { beforeEach, describe, expect, it, vi } from "vitest";

const db = {
  monitor: { findMany: vi.fn(), createMany: vi.fn(), deleteMany: vi.fn(), updateMany: vi.fn() },
};
vi.mock("./db", () => ({ getDb: () => db }));

const { MONITOR_DUE_AFTER_MS, MONITOR_SITE_LIMIT, addMonitor, listDueMonitors, listMonitors, recordRun, removeMonitor } =
  await import("./monitors");

const USER = "user_abc";
const A = "https://a.com/";

beforeEach(() => vi.clearAllMocks());

describe("addMonitor", () => {
  it("adds one row per requested device, scoped to the user", async () => {
    db.monitor.findMany.mockResolvedValue([]);
    expect(await addMonitor(USER, A, ["mobile", "desktop"])).toEqual({ ok: true });
    expect(db.monitor.findMany.mock.calls[0][0].where).toEqual({ clerkUserId: USER });
    expect(db.monitor.createMany).toHaveBeenCalledWith({
      data: [
        { clerkUserId: USER, url: A, strategy: "mobile" },
        { clerkUserId: USER, url: A, strategy: "desktop" },
      ],
      skipDuplicates: true,
    });
  });

  it("counts distinct websites toward the limit", async () => {
    const sites = ["https://1.com/", "https://2.com/", "https://3.com/"];
    db.monitor.findMany.mockResolvedValue(sites.flatMap((url) => [{ url, strategy: "mobile" }, { url, strategy: "desktop" }]));
    expect(MONITOR_SITE_LIMIT).toBe(3);
    expect(await addMonitor(USER, A, ["mobile"])).toEqual({ ok: false, reason: "limit" });
    expect(db.monitor.createMany).not.toHaveBeenCalled();
  });

  it("allows adding the other device to an already-monitored website at the limit", async () => {
    db.monitor.findMany.mockResolvedValue([
      { url: A, strategy: "mobile" },
      { url: "https://2.com/", strategy: "mobile" },
      { url: "https://3.com/", strategy: "mobile" },
    ]);
    expect(await addMonitor(USER, A, ["desktop"])).toEqual({ ok: true });
    expect(db.monitor.createMany.mock.calls[0][0].data).toEqual([{ clerkUserId: USER, url: A, strategy: "desktop" }]);
  });

  it("reports a duplicate when every requested device is already monitored", async () => {
    db.monitor.findMany.mockResolvedValue([{ url: A, strategy: "mobile" }]);
    expect(await addMonitor(USER, A, ["mobile"])).toEqual({ ok: false, reason: "duplicate" });
    expect(db.monitor.createMany).not.toHaveBeenCalled();
  });

  it("rolls back a new website when a concurrent add pushed the account past the limit", async () => {
    db.monitor.findMany
      .mockResolvedValueOnce([{ url: "https://1.com/", strategy: "mobile" }, { url: "https://2.com/", strategy: "mobile" }])
      .mockResolvedValueOnce([{ url: "https://1.com/" }, { url: "https://2.com/" }, { url: "https://3.com/" }, { url: A }]);
    expect(await addMonitor(USER, A, ["mobile"])).toEqual({ ok: false, reason: "limit" });
    expect(db.monitor.findMany.mock.calls[1][0]).toEqual({ where: { clerkUserId: USER }, distinct: ["url"], select: { url: true } });
    expect(db.monitor.deleteMany).toHaveBeenCalledWith({ where: { clerkUserId: USER, url: A } });
  });

  it("keeps a new website when the recount is within the limit", async () => {
    db.monitor.findMany.mockResolvedValueOnce([{ url: "https://1.com/", strategy: "mobile" }]).mockResolvedValueOnce([{ url: "https://1.com/" }, { url: A }]);
    expect(await addMonitor(USER, A, ["mobile"])).toEqual({ ok: true });
    expect(db.monitor.deleteMany).not.toHaveBeenCalled();
  });

  it("adds only the missing device when Both is requested for a partly monitored website", async () => {
    db.monitor.findMany.mockResolvedValue([{ url: A, strategy: "mobile" }]);
    expect(await addMonitor(USER, A, ["mobile", "desktop"])).toEqual({ ok: true });
    expect(db.monitor.createMany.mock.calls[0][0].data).toEqual([{ clerkUserId: USER, url: A, strategy: "desktop" }]);
  });
});

describe("listMonitors and removeMonitor", () => {
  it("lists only the user's monitors as plain values", async () => {
    db.monitor.findMany.mockResolvedValue([
      { url: A, strategy: "mobile", lastRunAt: new Date("2026-11-30T06:00:00.000Z"), lastStatus: "ok", lastErrorKind: null },
      { url: A, strategy: "desktop", lastRunAt: null, lastStatus: null, lastErrorKind: null },
    ]);
    const list = await listMonitors(USER);
    expect(db.monitor.findMany.mock.calls[0][0].where).toEqual({ clerkUserId: USER });
    expect(list).toEqual([
      { url: A, strategy: "mobile", lastRunAt: "2026-11-30T06:00:00.000Z", lastStatus: "ok", lastErrorKind: null },
      { url: A, strategy: "desktop", lastRunAt: null, lastStatus: null, lastErrorKind: null },
    ]);
  });

  it("removes every device for that website, only for the user", async () => {
    await removeMonitor(USER, A);
    expect(db.monitor.deleteMany).toHaveBeenCalledWith({ where: { clerkUserId: USER, url: A } });
  });
});

describe("listDueMonitors", () => {
  it("selects never-checked or older-than-20-hour monitors, oldest first", async () => {
    db.monitor.findMany.mockResolvedValue([]);
    const now = new Date("2026-11-30T06:00:00.000Z");
    await listDueMonitors(now, 25);
    const query = db.monitor.findMany.mock.calls[0][0];
    expect(MONITOR_DUE_AFTER_MS).toBe(20 * 60 * 60 * 1000);
    expect(query.where).toEqual({
      OR: [{ lastRunAt: null }, { lastRunAt: { lt: new Date("2026-11-29T10:00:00.000Z") } }],
    });
    expect(query.orderBy).toEqual([{ lastRunAt: { sort: "asc", nulls: "first" } }, { createdAt: "asc" }]);
    expect(query.take).toBe(25);
  });
});

describe("recordRun", () => {
  const at = new Date("2026-11-30T06:01:00.000Z");
  const monitor = { id: "m1", clerkUserId: USER };

  it("records a successful check, clears the old error and reports that the monitor exists", async () => {
    db.monitor.updateMany.mockResolvedValueOnce({ count: 1 });
    expect(await recordRun(monitor, { ok: true }, at)).toBe(true);
    expect(db.monitor.updateMany).toHaveBeenCalledWith({
      where: { id: "m1", clerkUserId: USER },
      data: { lastRunAt: at, lastStatus: "ok", lastErrorKind: null },
    });
  });

  it("records a failed check with only the error kind", async () => {
    db.monitor.updateMany.mockResolvedValueOnce({ count: 1 });
    await recordRun(monitor, { ok: false, kind: "timeout" }, at);
    expect(db.monitor.updateMany.mock.calls[0][0].data).toEqual({ lastRunAt: at, lastStatus: "failed", lastErrorKind: "timeout" });
  });
});

describe("recordRun when the monitor is gone", () => {
  it("returns false when no row was updated (monitor removed or account deleted)", async () => {
    db.monitor.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await recordRun({ id: "m1", clerkUserId: USER }, { ok: true }, new Date())).toBe(false);
  });
});
