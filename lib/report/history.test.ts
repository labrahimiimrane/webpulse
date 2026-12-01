import { describe, expect, it } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-preview.json";
import { psiResponseSchema, type PsiResponse } from "@/lib/pagespeed/schema";
import { extractAudits } from "./audits";
import { extractFieldData } from "./field";
import {
  collapseMonitorRuns,
  addHistoryEntry,
  createHistoryEntry,
  HISTORY_LIMIT,
  historyKey,
  parseHistoryEntry,
  shouldSaveToBrowser,
  sortHistory,
  toHistorySnapshot,
  type HistoryEntry,
} from "./history";
import { extractLabMetrics } from "./metrics";
import { buildRecommendations } from "./recommendations";
import { extractCategoryScores } from "./scores";

const full = psiResponseSchema.parse(fixture);
const FETCH = full.lighthouseResult.fetchTime;

/** The fixture plus fields a real PSI response carries that history must not store. */
const heavy = psiResponseSchema.parse({
  ...fixture,
  lighthouseResult: {
    ...fixture.lighthouseResult,
    fullPageScreenshot: { screenshot: { data: "data:image/jpeg;base64,AAAA" } },
    i18n: { rendererFormattedStrings: {} },
    timing: { total: 1234 },
    audits: {
      ...fixture.lighthouseResult.audits,
      "screenshot-thumbnails": { id: "screenshot-thumbnails", title: "Screenshot Thumbnails", details: { type: "filmstrip" } },
    },
  },
});

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function entry(n: number, overrides: Partial<HistoryEntry> = {}): HistoryEntry {
  const snapshot: PsiResponse = { ...full, lighthouseResult: { ...full.lighthouseResult, fetchTime: `2026-11-27T10:${String(n % 60).padStart(2, "0")}:00.000Z` } };
  return {
    ...createHistoryEntry(
      { url: `https://site${n}.example.com/`, strategy: "mobile", snapshot },
      { id: uuid(n), savedAt: `2026-11-27T12:${String(n % 60).padStart(2, "0")}:00.000Z` },
    ),
    ...overrides,
  };
}

describe("toHistorySnapshot", () => {
  const snapshot = toHistorySnapshot(heavy);

  it("renders the same report as the full response", () => {
    expect(extractCategoryScores(snapshot)).toEqual(extractCategoryScores(full));
    expect(extractLabMetrics(snapshot)).toEqual(extractLabMetrics(full));
    expect(extractFieldData(snapshot)).toEqual(extractFieldData(full));
    expect(extractAudits(snapshot)).toEqual(extractAudits(full));
    expect(buildRecommendations(extractAudits(snapshot))).toEqual(buildRecommendations(extractAudits(full)));
  });

  it("passes the PSI schema", () => {
    expect(psiResponseSchema.safeParse(snapshot).success).toBe(true);
  });

  it("drops screenshots, i18n, timing and unreferenced audits", () => {
    const lh = snapshot.lighthouseResult as Record<string, unknown>;
    expect(lh.fullPageScreenshot).toBeUndefined();
    expect(lh.i18n).toBeUndefined();
    expect(lh.timing).toBeUndefined();
    expect(snapshot.lighthouseResult.audits["screenshot-thumbnails"]).toBeUndefined();
    expect(Object.keys(snapshot.lighthouseResult.audits).sort()).toEqual(Object.keys(full.lighthouseResult.audits).sort());
    expect((snapshot as Record<string, unknown>)._comment).toBeUndefined();
  });

  it("keeps the report metadata", () => {
    expect(snapshot.lighthouseResult.fetchTime).toBe(FETCH);
    expect(snapshot.lighthouseResult.requestedUrl).toBe(full.lighthouseResult.requestedUrl);
    expect(snapshot.lighthouseResult.lighthouseVersion).toBe(full.lighthouseResult.lighthouseVersion);
  });
});

describe("parseHistoryEntry", () => {
  const valid = entry(1);
  const roundTrip = (value: unknown) => parseHistoryEntry(JSON.parse(JSON.stringify(value)));

  it("accepts a valid stored entry", () => {
    expect(roundTrip(valid)).toEqual(valid);
  });

  it.each([
    ["a non-object", "nope"],
    ["an array", [valid]],
    ["another version", { ...valid, v: 2 }],
    ["a bad id", { ...valid, id: "1" }],
    ["a non-public URL", { ...valid, url: "http://localhost:3000/" }],
    ["a non-string URL", { ...valid, url: 42 }],
    ["an unknown strategy", { ...valid, strategy: "tablet" }],
    ["a bad analyzedAt", { ...valid, analyzedAt: "yesterday" }],
    ["a bad savedAt", { ...valid, savedAt: "" }],
    ["an invalid snapshot", { ...valid, snapshot: { id: "x" } }],
    ["a fetchTime that disagrees with analyzedAt", { ...valid, analyzedAt: "2020-01-01T00:00:00.000Z" }],
  ])("rejects %s", (_label, value) => {
    expect(roundTrip(value)).toBeNull();
  });

  it("normalizes the stored URL", () => {
    expect(roundTrip({ ...valid, url: "site1.example.com" })?.url).toBe("https://site1.example.com/");
  });
});

describe("history list", () => {
  it("adds newest first", () => {
    expect(addHistoryEntry([entry(1)], entry(2)).map((e) => e.id)).toEqual([uuid(2), uuid(1)]);
  });

  it("keeps the existing entry for the same analysis", () => {
    const list = [entry(1)];
    const again = { ...entry(1), id: uuid(99), savedAt: "2026-11-28T00:00:00.000Z" };
    expect(historyKey(again)).toBe(historyKey(list[0]));
    expect(addHistoryEntry(list, again)).toBe(list);
  });

  it("adds a re-run of the same URL as a new entry", () => {
    const rerun = entry(1, { id: uuid(2) });
    const snapshot = { ...rerun.snapshot, lighthouseResult: { ...rerun.snapshot.lighthouseResult, fetchTime: "2026-11-27T11:00:00.000Z" } };
    const next = addHistoryEntry([entry(1)], { ...rerun, snapshot, analyzedAt: "2026-11-27T11:00:00.000Z" });
    expect(next).toHaveLength(2);
  });

  it(`caps at ${HISTORY_LIMIT}, dropping the oldest`, () => {
    let list: HistoryEntry[] = [];
    for (let n = 1; n <= HISTORY_LIMIT + 3; n++) list = addHistoryEntry(list, entry(n));
    expect(list).toHaveLength(HISTORY_LIMIT);
    expect(list[0].id).toBe(uuid(HISTORY_LIMIT + 3));
    expect(list.map((e) => e.id)).not.toContain(uuid(1));
  });

  it("sorts by savedAt, newest first", () => {
    expect(sortHistory([entry(1), entry(3), entry(2)]).map((e) => e.id)).toEqual([uuid(3), uuid(2), uuid(1)]);
  });
});

describe("parseHistoryEntry source", () => {
  it("keeps a manual or monitor source and leaves browser entries without one", () => {
    expect(parseHistoryEntry({ ...entry(1), source: "monitor" })?.source).toBe("monitor");
    expect(parseHistoryEntry({ ...entry(1), source: "manual" })?.source).toBe("manual");
    expect(parseHistoryEntry(entry(1))).not.toHaveProperty("source");
  });

  it("rejects any other source value", () => {
    expect(parseHistoryEntry({ ...entry(1), source: "cron" })).toBeNull();
    expect(parseHistoryEntry({ ...entry(1), source: 1 })).toBeNull();
  });
});

describe("collapseMonitorRuns", () => {
  it("keeps every manual entry and only the newest monitor run per website and device", () => {
    const site = "https://monitored.example.com/";
    const list: HistoryEntry[] = [
      { ...entry(1), url: site, source: "monitor" },
      { ...entry(2), url: site, source: "manual" },
      { ...entry(3), url: site, source: "monitor" },
      { ...entry(4), url: site, strategy: "desktop", source: "monitor" },
      entry(5),
    ];
    expect(collapseMonitorRuns(list).map((e) => e.id)).toEqual([entry(1).id, entry(2).id, entry(4).id, entry(5).id]);
  });

  it("returns browser-only lists unchanged", () => {
    const list = [entry(1), entry(2)];
    expect(collapseMonitorRuns(list)).toEqual(list);
  });
});

describe("shouldSaveToBrowser", () => {
  it("saves nothing until Clerk has loaded", () => {
    expect(shouldSaveToBrowser({ isLoaded: false, isSignedIn: undefined }, "k", null)).toBe(false);
    expect(shouldSaveToBrowser({ isLoaded: false, isSignedIn: false }, "k", null)).toBe(false);
  });

  it("saves nothing while signed in", () => {
    expect(shouldSaveToBrowser({ isLoaded: true, isSignedIn: true }, "k", null)).toBe(false);
  });

  it("saves a new analysis when signed out", () => {
    expect(shouldSaveToBrowser({ isLoaded: true, isSignedIn: false }, "k", null)).toBe(true);
    expect(shouldSaveToBrowser({ isLoaded: true, isSignedIn: false }, "k2", "k")).toBe(true);
  });

  it("saves the same analysis only once", () => {
    expect(shouldSaveToBrowser({ isLoaded: true, isSignedIn: false }, "k", "k")).toBe(false);
  });
});
