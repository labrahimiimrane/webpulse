import { describe, expect, it } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-success.json";
import { psiResponseSchema, type PsiResponse } from "@/lib/pagespeed/schema";
import { extractLabMetrics, formatMetricValue, METRIC_INFO, METRIC_ORDER } from "./metrics";

const base = psiResponseSchema.parse(fixture);

/** Fixture plus extra audits, without editing the shared JSON file. */
function withAudits(extra: Record<string, unknown>): PsiResponse {
  return psiResponseSchema.parse({
    ...fixture,
    lighthouseResult: { ...fixture.lighthouseResult, audits: { ...fixture.lighthouseResult.audits, ...extra } },
  });
}

const audit = (id: string, fields: Record<string, unknown>) => ({ [id]: { id, title: id, ...fields } });

describe("extractLabMetrics - fixture", () => {
  it("extracts LCP and leaves the missing audits unavailable", () => {
    expect(extractLabMetrics(base)).toEqual({
      lcp: { value: 5820, displayValue: "5.8 s", rating: "poor", source: "lab" },
      fcp: null,
      tbt: null,
      cls: null,
      speedIndex: null,
    });
  });
});

describe("extractLabMetrics - audit mapping", () => {
  it.each(METRIC_ORDER.map((key) => [key, METRIC_INFO[key].auditId] as const))(
    "%s reads audit %s",
    (key, auditId) => {
      const psi = withAudits(audit(auditId, { score: 0.95, numericValue: 42, displayValue: "x" }));
      expect(extractLabMetrics(psi)[key]).toEqual({ value: 42, displayValue: "x", rating: "good", source: "lab" });
    },
  );
});

describe("extractLabMetrics - rating and availability", () => {
  it("keeps the value but rates unavailable when the score is null", () => {
    const psi = withAudits(audit("total-blocking-time", { score: null, numericValue: 420, displayValue: "420 ms" }));
    expect(extractLabMetrics(psi).tbt).toEqual({
      value: 420,
      displayValue: "420 ms",
      rating: "unavailable",
      source: "lab",
    });
  });

  it("keeps the value but rates unavailable when the score is missing", () => {
    const psi = withAudits(audit("speed-index", { numericValue: 6100, displayValue: "6.1 s" }));
    expect(extractLabMetrics(psi).speedIndex?.rating).toBe("unavailable");
    expect(extractLabMetrics(psi).speedIndex?.value).toBe(6100);
  });

  it("is null when numericValue is missing", () => {
    const psi = withAudits(audit("first-contentful-paint", { score: 0.8, displayValue: "2.0 s" }));
    expect(extractLabMetrics(psi).fcp).toBeNull();
  });

  it("keeps a real CLS of 0 as 0 and rates it good", () => {
    const psi = withAudits(audit("cumulative-layout-shift", { score: 1, numericValue: 0, displayValue: "0" }));
    expect(extractLabMetrics(psi).cls).toEqual({ value: 0, displayValue: "0", rating: "good", source: "lab" });
  });

  it.each([
    [0.95, "good"],
    [0.6, "needs-improvement"],
    [0.12, "poor"],
  ] as const)("score %s -> %s", (score, rating) => {
    const psi = withAudits(audit("largest-contentful-paint", { score, numericValue: 1000 }));
    expect(extractLabMetrics(psi).lcp?.rating).toBe(rating);
  });
});

describe("display value fallback", () => {
  it.each([
    ["largest-contentful-paint", "lcp", 5820, "5.8 s"],
    ["first-contentful-paint", "fcp", 1800, "1.8 s"],
    ["speed-index", "speedIndex", 6149, "6.1 s"],
    ["cumulative-layout-shift", "cls", 0.04, "0.040"],
    ["total-blocking-time", "tbt", 1234.6, "1,235 ms"],
  ] as const)("%s formats %s when displayValue is missing", (auditId, key, value, expected) => {
    const psi = withAudits(audit(auditId, { score: 0.5, numericValue: value }));
    expect(extractLabMetrics(psi)[key]?.displayValue).toBe(expected);
  });

  it("formats when displayValue is blank", () => {
    const psi = withAudits(audit("total-blocking-time", { score: 0.5, numericValue: 420, displayValue: "   " }));
    expect(extractLabMetrics(psi).tbt?.displayValue).toBe("420 ms");
  });

  it("trims PSI display text", () => {
    const psi = withAudits(audit("total-blocking-time", { score: 0.5, numericValue: 420, displayValue: " 420 ms " }));
    expect(extractLabMetrics(psi).tbt?.displayValue).toBe("420 ms");
  });

  it("formatMetricValue formats each unit", () => {
    expect(formatMetricValue(0, "seconds")).toBe("0.0 s");
    expect(formatMetricValue(0.1, "unitless")).toBe("0.100");
    expect(formatMetricValue(12, "ms")).toBe("12 ms");
  });
});

describe("display constants", () => {
  it("orders the five metrics like the report mockup", () => {
    expect(METRIC_ORDER.map((k) => METRIC_INFO[k].short)).toEqual(["LCP", "FCP", "TBT", "CLS", "SI"]);
  });
});
