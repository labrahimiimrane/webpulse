import { describe, expect, it } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-success.json";
import { psiResponseSchema, type PsiResponse } from "@/lib/pagespeed/schema";
import { assessCoreWebVitals, extractFieldData, FIELD_METRIC_ORDER, type FieldMetric } from "./field";

/** Fixture with a replaced loadingExperience (the shared JSON file stays untouched). */
function withLoadingExperience(loadingExperience: unknown): PsiResponse {
  const { loadingExperience: _drop, ...rest } = fixture;
  void _drop;
  return psiResponseSchema.parse(loadingExperience === undefined ? rest : { ...rest, loadingExperience });
}

const dist = (good: number, ni: number, poor: number) => [
  { min: 0, max: 1, proportion: good },
  { min: 1, max: 2, proportion: ni },
  { min: 2, proportion: poor },
];

const FULL_METRICS = {
  LARGEST_CONTENTFUL_PAINT_MS: { percentile: 3100, category: "AVERAGE", distributions: dist(0.58, 0.27, 0.15) },
  INTERACTION_TO_NEXT_PAINT: { percentile: 240, category: "AVERAGE", distributions: dist(0.71, 0.21, 0.08) },
  CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 8, category: "FAST", distributions: dist(0.86, 0.09, 0.05) },
  FIRST_CONTENTFUL_PAINT_MS: { percentile: 2200, category: "AVERAGE", distributions: dist(0.52, 0.34, 0.14) },
  EXPERIMENTAL_TIME_TO_FIRST_BYTE: { percentile: 1100, category: "AVERAGE", distributions: dist(0.44, 0.41, 0.15) },
};

const field = (rating: FieldMetric["rating"]): FieldMetric => ({
  value: 1,
  displayValue: "1",
  rating,
  source: "field",
  distribution: null,
});

describe("extractFieldData - unavailable", () => {
  it("returns null for the fixture's empty metrics", () => {
    expect(extractFieldData(psiResponseSchema.parse(fixture))).toBeNull();
  });

  it("returns null when loadingExperience is missing", () => {
    expect(extractFieldData(withLoadingExperience(undefined))).toBeNull();
  });

  it("returns null when loadingExperience is malformed", () => {
    expect(extractFieldData(withLoadingExperience({ metrics: "nope" }))).toBeNull();
  });

  it("returns null when no metric has a usable percentile", () => {
    const psi = withLoadingExperience({ metrics: { LARGEST_CONTENTFUL_PAINT_MS: { category: "FAST" } } });
    expect(extractFieldData(psi)).toBeNull();
  });
});

describe("extractFieldData - full URL-scope sample", () => {
  const data = extractFieldData(withLoadingExperience({ id: "https://example.com/", metrics: FULL_METRICS }));

  it("is URL scope with a failed assessment", () => {
    expect(data?.scope).toBe("url");
    expect(data?.assessment).toBe("failed");
  });

  it("extracts all five metrics as field data", () => {
    expect(data && Object.keys(data.metrics).sort()).toEqual([...FIELD_METRIC_ORDER].sort());
    expect(data?.metrics.lcp).toEqual({
      value: 3100,
      displayValue: "3.1 s",
      rating: "needs-improvement",
      source: "field",
      distribution: { good: 0.58, needsImprovement: 0.27, poor: 0.15 },
    });
    expect(data?.metrics.inp).toMatchObject({ value: 240, displayValue: "240 ms" });
    expect(data?.metrics.fcp).toMatchObject({ displayValue: "2.2 s" });
    expect(data?.metrics.ttfb).toMatchObject({ displayValue: "1.1 s" });
  });

  it("scales CLS percentile by 100", () => {
    expect(data?.metrics.cls).toMatchObject({ value: 0.08, displayValue: "0.080", rating: "good" });
  });
});

describe("extractFieldData - scope, categories and buckets", () => {
  it("labels origin fallback as origin scope", () => {
    const psi = withLoadingExperience({ origin_fallback: true, metrics: FULL_METRICS });
    expect(extractFieldData(psi)?.scope).toBe("origin");
  });

  it.each([
    ["FAST", "good"],
    ["AVERAGE", "needs-improvement"],
    ["SLOW", "poor"],
    ["NONE", "unavailable"],
    [undefined, "unavailable"],
  ] as const)("category %s -> %s", (category, rating) => {
    const psi = withLoadingExperience({ metrics: { FIRST_CONTENTFUL_PAINT_MS: { percentile: 1000, category } } });
    expect(extractFieldData(psi)?.metrics.fcp?.rating).toBe(rating);
  });

  it("omits a metric without a percentile and keeps the rest", () => {
    const { INTERACTION_TO_NEXT_PAINT: inp, ...rest } = FULL_METRICS;
    const psi = withLoadingExperience({ metrics: { ...rest, INTERACTION_TO_NEXT_PAINT: { ...inp, percentile: undefined } } });
    const data = extractFieldData(psi);
    expect(data?.metrics.inp).toBeUndefined();
    expect(data?.metrics.lcp).toBeDefined();
  });

  it.each([[[]], [dist(0.5, 0.5, 0).slice(0, 2)], ["x"], [[...dist(0.5, 0.3, 0.2), { min: 9, proportion: 0 }]]])(
    "keeps the metric with distribution null for invalid buckets %#",
    (distributions) => {
      const psi = withLoadingExperience({ metrics: { FIRST_CONTENTFUL_PAINT_MS: { percentile: 1800, category: "FAST", distributions } } });
      expect(extractFieldData(psi)?.metrics.fcp).toMatchObject({ value: 1800, distribution: null });
    },
  );
});

describe("assessCoreWebVitals", () => {
  it("passes when LCP, INP and CLS are good", () => {
    expect(assessCoreWebVitals({ lcp: field("good"), inp: field("good"), cls: field("good") })).toBe("passed");
  });

  it("passes on LCP and CLS when INP is absent", () => {
    expect(assessCoreWebVitals({ lcp: field("good"), cls: field("good") })).toBe("passed");
  });

  it("fails when any present core metric is poor or needs improvement", () => {
    expect(assessCoreWebVitals({ lcp: field("good"), inp: field("poor"), cls: field("good") })).toBe("failed");
    expect(assessCoreWebVitals({ lcp: field("needs-improvement"), cls: field("good") })).toBe("failed");
  });

  it("is not assessed when CLS is missing and nothing failed", () => {
    expect(assessCoreWebVitals({ lcp: field("good"), inp: field("good") })).toBe("not-assessed");
  });

  it("fails when CLS is missing but LCP is poor", () => {
    expect(assessCoreWebVitals({ lcp: field("poor") })).toBe("failed");
  });

  it("is not assessed when a core rating is unavailable", () => {
    expect(assessCoreWebVitals({ lcp: field("unavailable"), cls: field("good") })).toBe("not-assessed");
  });

  it("ignores non-core metrics", () => {
    expect(
      assessCoreWebVitals({ lcp: field("good"), cls: field("good"), fcp: field("poor"), ttfb: field("poor") }),
    ).toBe("passed");
  });
});
