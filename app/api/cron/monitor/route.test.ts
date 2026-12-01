import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const runDueMonitors = vi.fn();
vi.mock("@/lib/workspace/run-monitors", () => ({ runDueMonitors: (...args: unknown[]) => runDueMonitors(...args) }));
vi.mock("@/lib/workspace/monitors", () => ({ listDueMonitors: vi.fn(), recordRun: vi.fn() }));
vi.mock("@/lib/workspace/saved-analyses", () => ({ saveAnalysis: vi.fn(), deleteMonitorRun: vi.fn(), trimMonitorHistory: vi.fn() }));
vi.mock("@/lib/pagespeed/client", () => ({ runPageSpeed: vi.fn() }));

const { GET } = await import("./route");
const { isAuthorized } = await import("@/lib/workspace/cron-auth");

const SECRET = "a".repeat(64);
const request = (authorization?: string) =>
  new Request("http://localhost/api/cron/monitor", authorization ? { headers: { authorization } } : undefined);

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "info").mockImplementation(() => {});
  runDueMonitors.mockResolvedValue({ checked: 1, saved: 1, failed: 0, skipped: 0, stoppedEarly: false });
});
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/cron/monitor", () => {
  it("refuses every request when CRON_SECRET isn't configured", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const res = await GET(request(`Bearer ${SECRET}`));
    expect(res.status).toBe(503);
    expect(runDueMonitors).not.toHaveBeenCalled();
  });

  it.each([undefined, "Bearer wrong", SECRET, `Basic ${SECRET}`])("returns 401 for %s", async (header) => {
    vi.stubEnv("CRON_SECRET", SECRET);
    const res = await GET(request(header));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({});
    expect(runDueMonitors).not.toHaveBeenCalled();
  });

  it("runs the due monitors with the right secret and returns counts only, uncached", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    const res = await GET(request(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ checked: 1, saved: 1, failed: 0, skipped: 0, stoppedEarly: false });
    expect(runDueMonitors.mock.calls[0][1]).toMatchObject({ budgetMs: 200_000, concurrency: 3 });
  });
});

describe("isAuthorized", () => {
  it("accepts only the exact bearer value", () => {
    expect(isAuthorized(`Bearer ${SECRET}`, SECRET)).toBe(true);
    expect(isAuthorized(`Bearer ${SECRET} `, SECRET)).toBe(false);
    expect(isAuthorized(null, SECRET)).toBe(false);
  });
});
