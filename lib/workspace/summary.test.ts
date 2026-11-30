import { describe, expect, it } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-preview.json";
import { psiResponseSchema } from "@/lib/pagespeed/schema";
import { toHistorySnapshot } from "@/lib/report/history";
import { extractLabMetrics } from "@/lib/report/metrics";
import { extractCategoryScores } from "@/lib/report/scores";
import { toSummarySnapshot } from "./summary";

const snapshot = toHistorySnapshot(psiResponseSchema.parse(fixture));

describe("toSummarySnapshot", () => {
  const summary = toSummarySnapshot(snapshot);

  it("keeps the scores and lab metrics lists and trends read", () => {
    expect(extractCategoryScores(summary)).toEqual(extractCategoryScores(snapshot));
    expect(extractLabMetrics(summary)).toEqual(extractLabMetrics(snapshot));
  });

  it("still passes the PSI schema with the same fetch time", () => {
    const parsed = psiResponseSchema.safeParse(summary);
    expect(parsed.success).toBe(true);
    expect(summary.lighthouseResult.fetchTime).toBe(snapshot.lighthouseResult.fetchTime);
  });

  it("drops audit details, descriptions and non-metric audits", () => {
    expect(Object.keys(summary.lighthouseResult.audits).sort()).toEqual(
      ["cumulative-layout-shift", "first-contentful-paint", "largest-contentful-paint", "speed-index", "total-blocking-time"].filter(
        (id) => id in snapshot.lighthouseResult.audits,
      ),
    );
    for (const audit of Object.values(summary.lighthouseResult.audits)) {
      expect(audit).not.toHaveProperty("details");
      expect(audit).not.toHaveProperty("description");
    }
    expect(JSON.stringify(summary).length).toBeLessThan(JSON.stringify(snapshot).length / 5);
  });
});
