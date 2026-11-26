// Category score normalization. Pure and client-safe: no server-only imports.
import type { PsiResponse } from "@/lib/pagespeed/schema";

export type CategoryKey = "performance" | "accessibility" | "bestPractices" | "seo";
/** Integers 0-100; null means unavailable (never shown as 0). */
export type CategoryScores = Record<CategoryKey, number | null>;
export type Rating = "good" | "needs-improvement" | "poor" | "unavailable";

export const CATEGORY_ORDER: readonly CategoryKey[] = ["performance", "accessibility", "bestPractices", "seo"];

export const CATEGORY_LABEL: Record<CategoryKey, string> = {
  performance: "Performance",
  accessibility: "Accessibility",
  bestPractices: "Best Practices",
  seo: "SEO",
};

export const PSI_CATEGORY_KEY: Record<CategoryKey, string> = {
  performance: "performance",
  accessibility: "accessibility",
  bestPractices: "best-practices",
  seo: "seo",
};

/** PSI 0-1 score -> integer 0-100, or null when missing, non-finite or out of range. */
export function normalizeScore(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0 || raw > 1) return null;
  return Math.round(raw * 100);
}

export function extractCategoryScores(psi: PsiResponse): CategoryScores {
  const categories = psi.lighthouseResult.categories;
  const scores = {} as CategoryScores;
  for (const key of CATEGORY_ORDER) {
    scores[key] = normalizeScore(categories[PSI_CATEGORY_KEY[key]]?.score);
  }
  return scores;
}

/** Rating from the normalized 0-100 value, so the number shown and its color always agree. */
export function scoreRating(score: number | null): Rating {
  if (score === null) return "unavailable";
  if (score >= 90) return "good";
  if (score >= 50) return "needs-improvement";
  return "poor";
}
