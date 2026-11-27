import { describe, expect, it } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-preview.json";
import { psiResponseSchema, type PsiResponse } from "@/lib/pagespeed/schema";
import type { HistoryEntry } from "./history";
import { buildTrend, compare, groupHistoryBySite, summarizeTrend } from "./trends";
import type { Strategy } from "@/lib/website-url";

const base = psiResponseSchema.parse(fixture);

/** A snapshot with chosen performance score (0-1) and LCP/CLS values; null removes them. */
function snapshot(opts: { perf?: number | null; lcp?: number | null; cls?: number | null; at: string }): PsiResponse {
  const lh = structuredClone(base.lighthouseResult);
  lh.fetchTime = opts.at;
  if (opts.perf !== undefined) lh.categories.performance = { ...lh.categories.performance, score: opts.perf };
  if (opts.lcp !== undefined) {
    if (opts.lcp === null) delete lh.audits["largest-contentful-paint"];
    else lh.audits["largest-contentful-paint"] = { ...lh.audits["largest-contentful-paint"], numericValue: opts.lcp };
  }
  if (opts.cls !== undefined && opts.cls !== null) {
    lh.audits["cumulative-layout-shift"] = { ...lh.audits["cumulative-layout-shift"], numericValue: opts.cls };
  }
  return { ...base, lighthouseResult: lh };
}

let n = 0;
function run(
  at: string,
  opts: { perf?: number | null; lcp?: number | null; cls?: number | null; url?: string; strategy?: Strategy } = {},
): HistoryEntry {
  n += 1;
  return {
    v: 1,
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    url: opts.url ?? "https://example.com/",
    strategy: opts.strategy ?? "mobile",
    analyzedAt: at,
    savedAt: at,
    snapshot: snapshot({ ...opts, at }),
  };
}

const T1 = "2026-11-25T10:00:00.000Z";
const T2 = "2026-11-26T10:00:00.000Z";
const T3 = "2026-11-27T10:00:00.000Z";

describe("groupHistoryBySite", () => {
  it("groups by URL and device, never mixing mobile and desktop", () => {
    const groups = groupHistoryBySite([
      run(T1),
      run(T2, { strategy: "desktop" }),
      run(T3),
      run(T1, { url: "https://other.example.com/" }),
    ]);
    expect(groups.map((g) => [g.url, g.strategy, g.runs.length])).toEqual([
      ["https://example.com/", "mobile", 2],
      ["https://example.com/", "desktop", 1],
      ["https://other.example.com/", "mobile", 1],
    ]);
  });

  it("orders runs oldest first", () => {
    const [group] = groupHistoryBySite([run(T3), run(T1), run(T2)]);
    expect(group.runs.map((r) => r.analyzedAt)).toEqual([T1, T2, T3]);
  });
});

describe("compare", () => {
  it.each([
    [70, 80, true, { direction: "better", amount: 10 }],
    [80, 70, true, { direction: "worse", amount: 10 }],
    [3000, 2500, false, { direction: "better", amount: 500 }],
    [0.05, 0.12, false, { direction: "worse", amount: 0.12 - 0.05 }],
    [42, 42, true, { direction: "same", amount: 0 }],
  ] as const)("%s -> %s (higher is better: %s)", (prev, curr, higher, expected) => {
    expect(compare(prev, curr, higher)).toEqual(expected);
  });

  it.each([
    [null, 50],
    [50, null],
    [null, null],
  ])("is null when either side is unavailable (%s, %s)", (prev, curr) => {
    expect(compare(prev, curr, true)).toBeNull();
  });
});

describe("buildTrend", () => {
  it("compares each run with the previous one", () => {
    const rows = buildTrend([run(T2, { perf: 0.7, lcp: 2500, cls: 0.05 }), run(T1, { perf: 0.6, lcp: 3000, cls: 0.1 })]);
    expect(rows.map((r) => r.analyzedAt)).toEqual([T1, T2]);
    expect(rows[0].scores.performance.change).toBeNull();
    expect(rows[1].scores.performance).toMatchObject({ value: 70, change: { direction: "better", amount: 10 } });
    expect(rows[1].metrics.lcp.change).toEqual({ direction: "better", amount: 500 });
    expect(rows[1].metrics.cls.change?.direction).toBe("better");
  });

  it("calls a rising CLS worse", () => {
    const rows = buildTrend([run(T1, { cls: 0.02 }), run(T2, { cls: 0.2 })]);
    expect(rows[1].metrics.cls.change?.direction).toBe("worse");
  });

  it("keeps unavailable values unavailable, with no change", () => {
    const rows = buildTrend([run(T1, { perf: 0.5, lcp: 3000 }), run(T2, { perf: null, lcp: null })]);
    expect(rows[1].scores.performance).toEqual({ value: null, display: null, change: null });
    expect(rows[1].metrics.lcp).toEqual({ value: null, display: null, change: null });
  });

  it("has no changes for a single run", () => {
    const [row] = buildTrend([run(T1)]);
    expect(Object.values(row.scores).every((v) => v.change === null)).toBe(true);
    expect(Object.values(row.metrics).every((v) => v.change === null)).toBe(true);
  });
});

describe("summarizeTrend", () => {
  it("compares the latest run with the first", () => {
    const summary = summarizeTrend(buildTrend([run(T1, { perf: 0.5 }), run(T2, { perf: 0.9 }), run(T3, { perf: 0.6 })]));
    expect(summary.performance).toEqual({ direction: "better", amount: 10 });
  });

  it("is all null with fewer than two runs", () => {
    expect(Object.values(summarizeTrend(buildTrend([run(T1)]))).every((c) => c === null)).toBe(true);
  });
});
