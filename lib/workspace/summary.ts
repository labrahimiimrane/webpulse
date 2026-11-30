import type { PsiResponse } from "@/lib/pagespeed/schema";
import { METRIC_INFO, METRIC_ORDER } from "@/lib/report/metrics";

const METRIC_AUDIT_IDS = new Set(METRIC_ORDER.map((key) => METRIC_INFO[key].auditId));

/**
 * A much smaller copy of a saved snapshot for lists and trends: category scores and the
 * lab-metric audits `extractCategoryScores` and `extractLabMetrics` read. It keeps the
 * snapshot shape, so it still passes `psiResponseSchema` and the same extractors work on it.
 */
export function toSummarySnapshot(snapshot: PsiResponse): PsiResponse {
  const lh = snapshot.lighthouseResult;

  const categories: PsiResponse["lighthouseResult"]["categories"] = {};
  for (const [key, category] of Object.entries(lh.categories)) {
    categories[key] = { id: category.id, title: category.title, score: category.score };
  }

  const audits: PsiResponse["lighthouseResult"]["audits"] = {};
  for (const [key, audit] of Object.entries(lh.audits)) {
    if (!METRIC_AUDIT_IDS.has(key)) continue;
    audits[key] = Object.fromEntries(
      Object.entries({
        id: audit.id,
        title: audit.title,
        score: audit.score,
        scoreDisplayMode: audit.scoreDisplayMode,
        displayValue: audit.displayValue,
        numericValue: audit.numericValue,
      }).filter(([, value]) => value !== undefined),
    ) as PsiResponse["lighthouseResult"]["audits"][string];
  }

  return {
    id: snapshot.id,
    analysisUTCTimestamp: snapshot.analysisUTCTimestamp,
    lighthouseResult: {
      requestedUrl: lh.requestedUrl,
      lighthouseVersion: lh.lighthouseVersion,
      fetchTime: lh.fetchTime,
      categories,
      audits,
    },
  };
}
