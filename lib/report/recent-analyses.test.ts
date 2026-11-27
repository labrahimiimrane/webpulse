import { describe, expect, it } from "vitest";
import {
  addRecentAnalysis,
  otherRecentAnalyses,
  parseRecentAnalyses,
  RECENT_ANALYSES_LIMIT,
  serializeRecentAnalyses,
  type RecentAnalysis,
} from "./recent-analyses";

const AT = "2026-11-27T10:00:00.000Z";

function entry(n: number, strategy: RecentAnalysis["strategy"] = "mobile"): RecentAnalysis {
  return { url: `https://site${n}.example.com/`, strategy, analyzedAt: AT };
}

function stored(items: unknown[], v: unknown = 1): string {
  return JSON.stringify({ v, items });
}

describe("parseRecentAnalyses", () => {
  it.each([
    ["null", null],
    ["empty string", ""],
    ["invalid JSON", "{not json"],
    ["JSON null", "null"],
    ["a bare array", JSON.stringify([entry(1)])],
    ["a number", "42"],
    ["a wrong version", stored([entry(1)], 2)],
    ["a missing version", JSON.stringify({ items: [entry(1)] })],
    ["non-array items", JSON.stringify({ v: 1, items: { 0: entry(1) } })],
  ])("returns [] for %s", (_label, raw) => {
    expect(parseRecentAnalyses(raw)).toEqual([]);
  });

  it("parses valid entries in order", () => {
    expect(parseRecentAnalyses(stored([entry(1), entry(2, "desktop")]))).toEqual([entry(1), entry(2, "desktop")]);
  });

  it.each([
    ["a non-public URL", { url: "localhost", strategy: "mobile", analyzedAt: AT }],
    ["a non-http URL", { url: "javascript:alert(1)", strategy: "mobile", analyzedAt: AT }],
    ["a non-string URL", { url: 42, strategy: "mobile", analyzedAt: AT }],
    ["an unknown strategy", { url: "example.com", strategy: "tablet", analyzedAt: AT }],
    ["an unparseable analyzedAt", { url: "example.com", strategy: "mobile", analyzedAt: "yesterday-ish" }],
    ["a non-string analyzedAt", { url: "example.com", strategy: "mobile", analyzedAt: 1_700_000_000_000 }],
    ["a missing field", { url: "example.com", strategy: "mobile" }],
    ["null", null],
    ["a string", "https://example.com/"],
  ])("drops an entry with %s and keeps the valid ones", (_label, bad) => {
    expect(parseRecentAnalyses(stored([bad, entry(1)]))).toEqual([entry(1)]);
  });

  it("ignores extra fields", () => {
    const raw = stored([{ ...entry(1), html: "<img src=x onerror=alert(1)>", score: 99 }]);
    expect(parseRecentAnalyses(raw)).toEqual([entry(1)]);
  });

  it("re-normalizes URLs through parseWebsiteUrl", () => {
    const raw = stored([{ url: "  Example.COM ", strategy: "desktop", analyzedAt: AT }]);
    expect(parseRecentAnalyses(raw)).toEqual([{ url: "https://example.com/", strategy: "desktop", analyzedAt: AT }]);
  });

  it("keeps only the first 5 valid entries", () => {
    const items = Array.from({ length: 8 }, (_, i) => entry(i));
    expect(parseRecentAnalyses(stored(items))).toEqual(items.slice(0, RECENT_ANALYSES_LIMIT));
  });
});

describe("addRecentAnalysis", () => {
  it("adds the entry at the front", () => {
    expect(addRecentAnalysis([entry(1)], entry(2))).toEqual([entry(2), entry(1)]);
  });

  it("de-duplicates by URL + strategy, keeping the newest", () => {
    const newer = { ...entry(1), analyzedAt: "2026-11-27T11:00:00.000Z" };
    expect(addRecentAnalysis([entry(2), entry(1)], newer)).toEqual([newer, entry(2)]);
  });

  it("keeps the same URL on a different device", () => {
    expect(addRecentAnalysis([entry(1, "mobile")], entry(1, "desktop"))).toEqual([
      entry(1, "desktop"),
      entry(1, "mobile"),
    ]);
  });

  it("caps the list at 5", () => {
    const list = Array.from({ length: 5 }, (_, i) => entry(i));
    const result = addRecentAnalysis(list, entry(9));
    expect(result).toHaveLength(RECENT_ANALYSES_LIMIT);
    expect(result[0]).toEqual(entry(9));
    expect(result).not.toContainEqual(entry(4));
  });

  it("does not mutate its input", () => {
    const list = [entry(1), entry(2)];
    const copy = structuredClone(list);
    addRecentAnalysis(list, entry(1));
    expect(list).toEqual(copy);
  });
});

describe("serializeRecentAnalyses", () => {
  it("round-trips through parseRecentAnalyses", () => {
    const list = [entry(1), entry(2, "desktop"), entry(3)];
    expect(parseRecentAnalyses(serializeRecentAnalyses(list))).toEqual(list);
  });

  it("round-trips an empty list", () => {
    expect(parseRecentAnalyses(serializeRecentAnalyses([]))).toEqual([]);
  });
});

describe("otherRecentAnalyses", () => {
  it("excludes the current URL + strategy only", () => {
    const list = [entry(1, "mobile"), entry(1, "desktop"), entry(2)];
    expect(otherRecentAnalyses(list, { url: entry(1).url, strategy: "mobile" })).toEqual([
      entry(1, "desktop"),
      entry(2),
    ]);
  });

  it("returns everything when the current report is not listed", () => {
    expect(otherRecentAnalyses([entry(1)], { url: entry(2).url, strategy: "mobile" })).toEqual([entry(1)]);
  });
});
