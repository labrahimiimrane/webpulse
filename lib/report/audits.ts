// Lighthouse audit classification. Pure and client-safe: no server-only imports.
import { z } from "zod";
import type { PsiAudit, PsiResponse } from "@/lib/pagespeed/schema";
import { formatMetricValue } from "./metrics";
import {
  CATEGORY_ORDER,
  normalizeScore,
  PSI_CATEGORY_KEY,
  scoreRating,
  type CategoryKey,
  type Rating,
} from "./scores";

export type AuditStatus = "opportunity" | "failed" | "passed";

export type AuditResult = {
  id: string;
  title: string;
  /** Lighthouse's description, inline Markdown. */
  description: string | null;
  category: CategoryKey;
  /** Normalized 0-100. */
  score: number | null;
  rating: Rating;
  status: AuditStatus;
  displayValue: string | null;
  /** Opportunities only. */
  savingsMs: number | null;
  savingsDisplay: string | null;
  /** Raw Lighthouse `details`, parsed for display by parseDetailsTable. */
  details: unknown;
};

export type AuditResults = {
  opportunities: AuditResult[];
  failed: AuditResult[];
  passed: AuditResult[];
  /** informative / notApplicable / manual / error / unscored audits, not displayed. */
  hiddenCount: number;
};

// Local, loose schema: a malformed auditRefs list drops that category, never fails the report.
const auditRefsSchema = z.array(z.looseObject({ id: z.string(), group: z.string().optional() }));
const EXCLUDED_GROUPS = new Set(["metrics", "hidden"]);
const HIDDEN_MODES = new Set(["informative", "notApplicable", "manual", "error"]);

function savingsOf(details: unknown): number | null {
  if (typeof details !== "object" || details === null) return null;
  const ms = (details as { overallSavingsMs?: unknown }).overallSavingsMs;
  return typeof ms === "number" && Number.isFinite(ms) && ms > 0 ? ms : null;
}

function isOpportunityType(details: unknown): boolean {
  return typeof details === "object" && details !== null && (details as { type?: unknown }).type === "opportunity";
}

function classify(audit: PsiAudit, category: CategoryKey): AuditResult | null {
  const raw = audit.score;
  if (
    (audit.scoreDisplayMode && HIDDEN_MODES.has(audit.scoreDisplayMode)) ||
    typeof raw !== "number" ||
    !Number.isFinite(raw) ||
    raw < 0 ||
    raw > 1
  ) {
    return null;
  }

  const score = normalizeScore(raw);
  const rating = scoreRating(score);
  const savingsMs = savingsOf(audit.details);
  let status: AuditStatus;
  if (rating === "good") status = "passed";
  else if (savingsMs !== null || isOpportunityType(audit.details)) status = "opportunity";
  else status = "failed";

  const opportunitySavings = status === "opportunity" ? savingsMs : null;
  const displayValue = typeof audit.displayValue === "string" ? audit.displayValue.trim() || null : null;

  return {
    id: audit.id,
    title: audit.title,
    description: typeof audit.description === "string" ? audit.description : null,
    category,
    score,
    rating,
    status,
    displayValue,
    savingsMs: opportunitySavings,
    savingsDisplay: opportunitySavings === null ? null : formatMetricValue(opportunitySavings, "seconds"),
    details: audit.details,
  };
}

const byTitle = (a: AuditResult, b: AuditResult) => a.title.localeCompare(b.title, "en");
const byScore = (a: AuditResult, b: AuditResult) => (a.score ?? 0) - (b.score ?? 0);

export function extractAudits(psi: PsiResponse): AuditResults {
  const { categories, audits } = psi.lighthouseResult;
  const seen = new Set<string>();
  const results: AuditResults = { opportunities: [], failed: [], passed: [], hiddenCount: 0 };

  for (const category of CATEGORY_ORDER) {
    const refs = auditRefsSchema.safeParse(categories[PSI_CATEGORY_KEY[category]]?.auditRefs);
    if (!refs.success) continue;
    for (const ref of refs.data) {
      if (ref.group && EXCLUDED_GROUPS.has(ref.group)) continue;
      if (seen.has(ref.id)) continue;
      const audit = audits[ref.id];
      if (!audit) continue;
      seen.add(ref.id);
      const result = classify(audit, category);
      if (!result) {
        results.hiddenCount += 1;
        continue;
      }
      if (result.status === "opportunity") results.opportunities.push(result);
      else if (result.status === "failed") results.failed.push(result);
      else results.passed.push(result);
    }
  }

  results.opportunities.sort(
    (a, b) => (b.savingsMs ?? -Infinity) - (a.savingsMs ?? -Infinity) || byScore(a, b) || byTitle(a, b),
  );
  results.failed.sort((a, b) => byScore(a, b) || byTitle(a, b));
  results.passed.sort(byTitle);
  return results;
}

export type CategoryAudits = Pick<AuditResults, "opportunities" | "failed" | "passed">;

/** Splits results by category, keeping extractAudits' sort order. Every category key is present. */
export function groupAuditsByCategory(results: AuditResults): Record<CategoryKey, CategoryAudits> {
  const grouped = {} as Record<CategoryKey, CategoryAudits>;
  for (const key of CATEGORY_ORDER) {
    grouped[key] = {
      opportunities: results.opportunities.filter((a) => a.category === key),
      failed: results.failed.filter((a) => a.category === key),
      passed: results.passed.filter((a) => a.category === key),
    };
  }
  return grouped;
}
