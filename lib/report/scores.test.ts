import { describe, expect, it } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-success.json";
import { psiResponseSchema, type PsiResponse } from "@/lib/pagespeed/schema";
import { CATEGORY_LABEL, CATEGORY_ORDER, extractCategoryScores, normalizeScore, scoreRating } from "./scores";

const base = psiResponseSchema.parse(fixture);

function withCategories(categories: Record<string, unknown>): PsiResponse {
  return psiResponseSchema.parse({ ...fixture, lighthouseResult: { ...fixture.lighthouseResult, categories } });
}

const cat = (id: string, score: number | null) => ({ id, title: id, score });

describe("extractCategoryScores", () => {
  it("normalizes the fixture, keeping a null score unavailable", () => {
    expect(extractCategoryScores(base)).toEqual({
      performance: 47,
      accessibility: 94,
      bestPractices: 78,
      seo: null,
    });
  });

  it("maps best-practices to bestPractices", () => {
    const psi = withCategories({ "best-practices": cat("best-practices", 0.5) });
    expect(extractCategoryScores(psi).bestPractices).toBe(50);
  });

  it("returns null for a missing category key", () => {
    const psi = withCategories({ performance: cat("performance", 0.9) });
    expect(extractCategoryScores(psi)).toEqual({
      performance: 90,
      accessibility: null,
      bestPractices: null,
      seo: null,
    });
  });

  it("keeps a real 0 as 0, never null", () => {
    const psi = withCategories({ performance: cat("performance", 0) });
    expect(extractCategoryScores(psi).performance).toBe(0);
  });
});

describe("normalizeScore", () => {
  it.each([
    [0, 0],
    [0.47, 47],
    [0.475, 48],
    [0.895, 90],
    [1, 100],
  ])("%s -> %s", (raw, expected) => {
    expect(normalizeScore(raw)).toBe(expected);
  });

  it.each([null, undefined, Number.NaN, Number.POSITIVE_INFINITY, -0.1, 1.2, "0.9"])(
    "%s -> null (unavailable)",
    (raw) => {
      expect(normalizeScore(raw)).toBeNull();
    },
  );
});

describe("scoreRating", () => {
  it.each([
    [0, "poor"],
    [49, "poor"],
    [50, "needs-improvement"],
    [89, "needs-improvement"],
    [90, "good"],
    [100, "good"],
    [null, "unavailable"],
  ] as const)("%s -> %s", (score, rating) => {
    expect(scoreRating(score)).toBe(rating);
  });
});

describe("display constants", () => {
  it("orders and labels the four categories", () => {
    expect(CATEGORY_ORDER).toEqual(["performance", "accessibility", "bestPractices", "seo"]);
    expect(CATEGORY_ORDER.map((k) => CATEGORY_LABEL[k])).toEqual([
      "Performance",
      "Accessibility",
      "Best Practices",
      "SEO",
    ]);
  });
});
