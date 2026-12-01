import { describe, expect, it, vi } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-preview.json";
import type { PageSpeedResult } from "@/lib/pagespeed/client";
import { psiResponseSchema } from "@/lib/pagespeed/schema";
import type { DueMonitor } from "./monitors";
import { runDueMonitors, type RunMonitorsDeps } from "./run-monitors";

const psi = psiResponseSchema.parse(fixture);
const ok: PageSpeedResult = { ok: true, data: psi };
const fail = (kind: "timeout" | "rate_limited" | "not_configured" | "unreachable"): PageSpeedResult => ({ ok: false, error: { kind } });

function monitors(n: number): DueMonitor[] {
  return Array.from({ length: n }, (_, i) => ({ id: `m${i}`, clerkUserId: `user_${i}`, url: `https://s${i}.com/`, strategy: "mobile" as const }));
}

function deps(overrides: Partial<RunMonitorsDeps> = {}) {
  let clock = 1_000_000;
  const base: RunMonitorsDeps = {
    listDue: vi.fn(async () => monitors(3)),
    analyze: vi.fn(async () => ok),
    save: vi.fn(async () => {}),
    record: vi.fn(async () => true),
    discard: vi.fn(async () => {}),
    trim: vi.fn(async () => {}),
    toSnapshot: vi.fn((p) => p),
    now: () => clock,
  };
  return { d: { ...base, ...overrides }, advance: (ms: number) => (clock += ms) };
}

describe("runDueMonitors", () => {
  it("saves each successful check as a monitor run for its owner and records ok", async () => {
    const { d } = deps();
    const summary = await runDueMonitors(d, { budgetMs: 60_000 });
    expect(summary).toEqual({ checked: 3, saved: 3, failed: 0, skipped: 0, stoppedEarly: false });
    expect(d.save).toHaveBeenCalledWith("user_1", { url: "https://s1.com/", strategy: "mobile", snapshot: psi }, "monitor");
    expect(d.record).toHaveBeenCalledWith(expect.objectContaining({ id: "m1", clerkUserId: "user_1" }), { ok: true }, expect.any(Date));
  });

  it("records a failure's error kind without saving", async () => {
    const { d } = deps({ listDue: vi.fn(async () => monitors(1)), analyze: vi.fn(async () => fail("timeout")) });
    const summary = await runDueMonitors(d, { budgetMs: 60_000 });
    expect(summary).toMatchObject({ checked: 1, saved: 0, failed: 1, stoppedEarly: false });
    expect(d.save).not.toHaveBeenCalled();
    expect(d.record).toHaveBeenCalledWith(expect.anything(), { ok: false, kind: "timeout" }, expect.any(Date));
  });

  it.each(["rate_limited", "not_configured"] as const)("stops starting new checks after %s", async (kind) => {
    const { d } = deps({ listDue: vi.fn(async () => monitors(6)), analyze: vi.fn(async () => fail(kind)) });
    const summary = await runDueMonitors(d, { budgetMs: 60_000, concurrency: 1 });
    expect(summary).toEqual({ checked: 1, saved: 0, failed: 1, skipped: 5, stoppedEarly: true });
  });

  it("stops starting new checks once the time budget is used", async () => {
    const holder: { advance?: (ms: number) => number } = {};
    const { d, advance } = deps({
      listDue: vi.fn(async () => monitors(5)),
      analyze: vi.fn(async () => {
        holder.advance?.(30_000);
        return ok;
      }),
    });
    holder.advance = advance;
    const summary = await runDueMonitors(d, { budgetMs: 60_000, concurrency: 1 });
    expect(summary).toMatchObject({ checked: 2, saved: 2, skipped: 3, stoppedEarly: false });
  });

  it("leaves a monitor due when saving fails (no recordRun), and keeps going", async () => {
    const save = vi.fn(async (user: string) => {
      if (user === "user_0") throw new Error("db down");
    });
    const { d } = deps({ save });
    const summary = await runDueMonitors(d, { budgetMs: 60_000, concurrency: 1 });
    expect(summary).toMatchObject({ checked: 3, saved: 2, failed: 1 });
    expect(d.record).not.toHaveBeenCalledWith(expect.objectContaining({ id: "m0" }), expect.anything(), expect.anything());
  });

  it("discards the saved run when its monitor is gone by the time it is recorded", async () => {
    const record = vi.fn(async (m: { id: string }) => m.id !== "m1");
    const { d } = deps({ record });
    const summary = await runDueMonitors(d, { budgetMs: 60_000, concurrency: 1 });
    expect(summary).toEqual({ checked: 3, saved: 2, failed: 0, skipped: 0, stoppedEarly: false });
    expect(d.discard).toHaveBeenCalledTimes(1);
    expect(d.discard).toHaveBeenCalledWith("user_1", "https://s1.com/", "mobile", psi.lighthouseResult.fetchTime);
  });

  it("never discards when every monitor still exists", async () => {
    const { d } = deps();
    expect(await runDueMonitors(d, { budgetMs: 60_000 })).toMatchObject({ saved: 3, failed: 0 });
    expect(d.discard).not.toHaveBeenCalled();
  });

  it("counts a failed discard as a failed check", async () => {
    const { d } = deps({
      listDue: vi.fn(async () => monitors(1)),
      record: vi.fn(async () => false),
      discard: vi.fn(async () => {
        throw new Error("db down");
      }),
    });
    expect(await runDueMonitors(d, { budgetMs: 60_000 })).toEqual({ checked: 1, saved: 0, failed: 1, skipped: 0, stoppedEarly: false });
  });

  it("never discards on a failed check, even when the monitor is gone", async () => {
    const { d } = deps({ listDue: vi.fn(async () => monitors(1)), analyze: vi.fn(async () => fail("timeout")), record: vi.fn(async () => false) });
    expect(await runDueMonitors(d, { budgetMs: 60_000 })).toMatchObject({ saved: 0, failed: 1 });
    expect(d.save).not.toHaveBeenCalled();
    expect(d.discard).not.toHaveBeenCalled();
  });

  it("trims each kept run's website and device after recording it", async () => {
    const { d } = deps({ listDue: vi.fn(async () => monitors(1)) });
    expect(await runDueMonitors(d, { budgetMs: 60_000 })).toMatchObject({ saved: 1, failed: 0 });
    expect(d.trim).toHaveBeenCalledTimes(1);
    expect(d.trim).toHaveBeenCalledWith("user_0", "https://s0.com/", "mobile");
    expect(vi.mocked(d.record).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(d.trim).mock.invocationCallOrder[0]);
  });

  it("never trims when the run is discarded, so no older run is lost", async () => {
    const { d } = deps({ listDue: vi.fn(async () => monitors(1)), record: vi.fn(async () => false) });
    await runDueMonitors(d, { budgetMs: 60_000 });
    expect(d.discard).toHaveBeenCalledTimes(1);
    expect(d.trim).not.toHaveBeenCalled();
  });

  it("keeps a run counted as saved when the trim fails", async () => {
    const { d } = deps({
      listDue: vi.fn(async () => monitors(1)),
      trim: vi.fn(async () => {
        throw new Error("db down");
      }),
    });
    expect(await runDueMonitors(d, { budgetMs: 60_000 })).toEqual({ checked: 1, saved: 1, failed: 0, skipped: 0, stoppedEarly: false });
  });

  it("neither records nor trims when the save fails", async () => {
    const { d } = deps({
      listDue: vi.fn(async () => monitors(1)),
      save: vi.fn(async () => {
        throw new Error("db down");
      }),
    });
    expect(await runDueMonitors(d, { budgetMs: 60_000 })).toMatchObject({ saved: 0, failed: 1 });
    expect(d.record).not.toHaveBeenCalled();
    expect(d.trim).not.toHaveBeenCalled();
  });

  it("does nothing when no monitors are due", async () => {
    const { d } = deps({ listDue: vi.fn(async () => []) });
    expect(await runDueMonitors(d, { budgetMs: 60_000 })).toEqual({ checked: 0, saved: 0, failed: 0, skipped: 0, stoppedEarly: false });
  });
});
