// Prioritized recommendations from failing audits. Pure and client-safe.
import type { AuditResult, AuditResults } from "./audits";
import { parseInlineMarkdown } from "./markdown";
import { RECOMMENDATION_COPY } from "./recommendation-copy";
import { CATEGORY_ORDER, type CategoryKey, type Rating } from "./scores";

export type Recommendation = {
  auditId: string;
  category: CategoryKey;
  title: string;
  rating: Rating;
  savingsDisplay: string | null;
  /** 1-based rank across all recommendations. */
  priority: number;
  source: "curated" | "lighthouse";
  /** Curated: plain text. Lighthouse: Google's description (inline Markdown). */
  whyItMatters: string | null;
  /** Curated only. */
  howToFix: string | null;
  /** First safe https link in Google's description, as a canonical href. */
  docsUrl: string | null;
};

export const TOP_RECOMMENDATIONS = 5;

const TIER: Record<CategoryKey, number> = { performance: 0, accessibility: 0, bestPractices: 1, seo: 1 };
const ratingRank = (r: Rating) => (r === "poor" ? 0 : r === "needs-improvement" ? 1 : 2);

/** Only links that passed parseInlineMarkdown's https check, so the safety rules live in one place. */
function firstDocsUrl(description: string | null): string | null {
  if (!description) return null;
  const link = parseInlineMarkdown(description).find((n) => n.type === "link");
  return link?.type === "link" ? link.href : null;
}

function compare(a: AuditResult, b: AuditResult): number {
  return (
    TIER[a.category] - TIER[b.category] ||
    ratingRank(a.rating) - ratingRank(b.rating) ||
    (b.savingsMs ?? -Infinity) - (a.savingsMs ?? -Infinity) ||
    a.title.localeCompare(b.title, "en")
  );
}

export function buildRecommendations(results: AuditResults): Recommendation[] {
  // Two missing savings subtract to NaN, which || treats as a tie and falls through to the title.
  const failing = [...results.opportunities, ...results.failed].sort(compare);

  return failing.map((audit, index) => {
    const curated = Object.hasOwn(RECOMMENDATION_COPY, audit.id) ? RECOMMENDATION_COPY[audit.id] : undefined;
    return {
      auditId: audit.id,
      category: audit.category,
      title: curated?.title ?? audit.title,
      rating: audit.rating,
      savingsDisplay: audit.savingsDisplay,
      priority: index + 1,
      source: curated ? "curated" : "lighthouse",
      whyItMatters: curated?.whyItMatters ?? audit.description,
      howToFix: curated?.howToFix ?? null,
      docsUrl: firstDocsUrl(audit.description),
    };
  });
}

export function topRecommendations(recs: Recommendation[], count = TOP_RECOMMENDATIONS): Recommendation[] {
  return recs.slice(0, count);
}

export function groupRecommendationsByCategory(recs: Recommendation[]): Record<CategoryKey, Recommendation[]> {
  const grouped = {} as Record<CategoryKey, Recommendation[]>;
  for (const key of CATEGORY_ORDER) grouped[key] = recs.filter((r) => r.category === key);
  return grouped;
}
