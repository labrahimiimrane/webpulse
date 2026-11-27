import { describe, expect, it } from "vitest";
import { parseDetailsTable } from "@/lib/report/audit-details";
import { extractAudits } from "@/lib/report/audits";
import { extractFieldData } from "@/lib/report/field";
import { extractLabMetrics } from "@/lib/report/metrics";
import { buildRecommendations, TOP_RECOMMENDATIONS } from "@/lib/report/recommendations";
import { CATEGORY_ORDER, extractCategoryScores, scoreRating } from "@/lib/report/scores";
import raw from "./fixtures/psi-preview.json";
import { psiResponseSchema } from "./schema";

// The /report/preview fixture must exercise every report section, or the
// responsive and accessibility checks that rely on it miss states.
const psi = psiResponseSchema.parse(raw);

describe("psi-preview fixture", () => {
  it("has four scores covering good, needs-improvement and poor", () => {
    const scores = extractCategoryScores(psi);
    const values = CATEGORY_ORDER.map((key) => scores[key]);
    expect(values.every((score) => score !== null)).toBe(true);
    const ratings = new Set(values.map((score) => scoreRating(score)));
    expect(ratings).toEqual(new Set(["good", "needs-improvement", "poor"]));
  });

  it("has all five lab metrics", () => {
    const metrics = Object.values(extractLabMetrics(psi));
    expect(metrics).toHaveLength(5);
    expect(metrics.every((metric) => metric !== null)).toBe(true);
  });

  it("has origin-scope field data", () => {
    expect(extractFieldData(psi)?.scope).toBe("origin");
  });

  it("has opportunities, failed and passed audits", () => {
    const audits = extractAudits(psi);
    expect(audits.opportunities.length).toBeGreaterThanOrEqual(2);
    expect(audits.failed.length).toBeGreaterThanOrEqual(2);
    expect(audits.passed.length).toBeGreaterThanOrEqual(3);
  });

  it("has a truncated details table with a URL column", () => {
    const { opportunities, failed, passed } = extractAudits(psi);
    const tables = [...opportunities, ...failed, ...passed].map((audit) => parseDetailsTable(audit.details));
    expect(
      tables.some((table) => table !== null && table.hiddenRowCount > 0 && table.rows.some((row) => row.some((cell) => cell.kind === "url"))),
    ).toBe(true);
  });

  it("has enough recommendations to show the full list", () => {
    expect(buildRecommendations(extractAudits(psi)).length).toBeGreaterThan(TOP_RECOMMENDATIONS);
  });

  it("only uses example.com domains", () => {
    const urls = JSON.stringify(raw).match(/https?:\/\/[^\s"')\]]+/g) ?? [];
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      const host = new URL(url).hostname;
      // Lighthouse doc links in descriptions are the only other allowed host.
      if (host === "developer.chrome.com") continue;
      expect(host === "example.com" || host.endsWith(".example.com"), url).toBe(true);
    }
  });
});
