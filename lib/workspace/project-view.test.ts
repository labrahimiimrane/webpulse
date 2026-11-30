import { describe, expect, it } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-preview.json";
import { psiResponseSchema, type PsiResponse } from "@/lib/pagespeed/schema";
import type { HistoryEntry } from "@/lib/report/history";
import { extractCategoryScores } from "@/lib/report/scores";
import { isProjectId, latestBySite, parseProjectName, PROJECT_MESSAGES } from "./project-view";

const full = psiResponseSchema.parse(fixture);

function entry(id: string, url: string, strategy: "mobile" | "desktop", analyzedAt: string, source?: "manual" | "monitor"): HistoryEntry {
  const snapshot: PsiResponse = { ...full, lighthouseResult: { ...full.lighthouseResult, fetchTime: analyzedAt } };
  return { v: 1, id, url, strategy, analyzedAt, savedAt: analyzedAt, snapshot, ...(source ? { source } : {}) };
}

describe("parseProjectName", () => {
  it("trims and accepts 1 to 60 characters", () => {
    expect(parseProjectName("  Acme  ")).toEqual({ ok: true, name: "Acme" });
    expect(parseProjectName("x".repeat(60))).toEqual({ ok: true, name: "x".repeat(60) });
  });

  it("rejects empty, whitespace, too long and non-string names", () => {
    expect(parseProjectName("   ")).toEqual({ ok: false, message: PROJECT_MESSAGES.nameEmpty });
    expect(parseProjectName(null)).toEqual({ ok: false, message: PROJECT_MESSAGES.nameEmpty });
    expect(parseProjectName("x".repeat(61))).toEqual({ ok: false, message: PROJECT_MESSAGES.nameLong });
  });
});

describe("isProjectId", () => {
  it("accepts only UUIDs", () => {
    expect(isProjectId("00000000-0000-4000-8000-0000000000aa")).toBe(true);
    expect(isProjectId("abc")).toBe(false);
    expect(isProjectId(undefined)).toBe(false);
  });
});

describe("latestBySite", () => {
  it("picks the newest run per device across sources, counts runs, and keeps the given site order", () => {
    const entries = [
      entry("m1", "https://a.com/", "mobile", "2026-11-28T06:00:00.000Z", "monitor"),
      entry("m2", "https://a.com/", "mobile", "2026-11-30T06:00:00.000Z", "monitor"),
      entry("x1", "https://a.com/", "mobile", "2026-11-29T10:00:00.000Z", "manual"),
      entry("d1", "https://a.com/", "desktop", "2026-11-27T10:00:00.000Z"),
      entry("o1", "https://other.com/", "mobile", "2026-11-30T10:00:00.000Z"),
    ];
    const [b, a] = latestBySite(entries, ["https://b.com/", "https://a.com/"]);
    expect(b).toEqual({ url: "https://b.com/", devices: { mobile: { runs: 0, latest: null }, desktop: { runs: 0, latest: null } } });
    expect(a.url).toBe("https://a.com/");
    expect(a.devices.mobile.runs).toBe(3);
    expect(a.devices.mobile.latest?.id).toBe("m2");
    expect(a.devices.mobile.latest?.scores).toEqual(extractCategoryScores(full));
    expect(a.devices.desktop).toMatchObject({ runs: 1, latest: { id: "d1", analyzedAt: "2026-11-27T10:00:00.000Z" } });
  });
});
