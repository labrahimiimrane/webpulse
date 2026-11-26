// Lighthouse lab metrics. Pure and client-safe: no server-only imports.
import type { PsiAudit, PsiResponse } from "@/lib/pagespeed/schema";
import { normalizeScore, scoreRating, type Rating } from "./scores";

export type MetricKey = "lcp" | "fcp" | "cls" | "tbt" | "speedIndex";

export type Metric = {
  /** Native unit: ms, or unitless for CLS. */
  value: number;
  /** PSI's display text, or our fallback formatting. */
  displayValue: string;
  rating: Rating;
  source: "lab" | "field";
};

/** Every Metric here has source "lab"; null means unavailable (never 0). */
export type LabMetrics = Record<MetricKey, Metric | null>;

export type MetricUnit = "seconds" | "unitless" | "ms";

export const METRIC_INFO: Record<MetricKey, { auditId: string; short: string; name: string; unit: MetricUnit }> = {
  lcp: { auditId: "largest-contentful-paint", short: "LCP", name: "Largest Contentful Paint", unit: "seconds" },
  fcp: { auditId: "first-contentful-paint", short: "FCP", name: "First Contentful Paint", unit: "seconds" },
  cls: { auditId: "cumulative-layout-shift", short: "CLS", name: "Cumulative Layout Shift", unit: "unitless" },
  tbt: { auditId: "total-blocking-time", short: "TBT", name: "Total Blocking Time", unit: "ms" },
  speedIndex: { auditId: "speed-index", short: "SI", name: "Speed Index", unit: "seconds" },
};

export const METRIC_ORDER: readonly MetricKey[] = ["lcp", "fcp", "tbt", "cls", "speedIndex"];

const seconds = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const threeDecimals = new Intl.NumberFormat("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const wholeMs = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Deterministic fallback when PSI gives no display text. */
export function formatMetricValue(value: number, unit: MetricUnit): string {
  switch (unit) {
    case "seconds":
      return `${seconds.format(value / 1000)} s`;
    case "unitless":
      return threeDecimals.format(value);
    case "ms":
      return `${wholeMs.format(value)} ms`;
  }
}

function toLabMetric(audit: PsiAudit | undefined, unit: MetricUnit): Metric | null {
  const value = audit?.numericValue;
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const text = typeof audit?.displayValue === "string" ? audit.displayValue.trim() : "";
  return {
    value,
    displayValue: text || formatMetricValue(value, unit),
    // Lighthouse's per-audit score already applies device-specific thresholds.
    rating: scoreRating(normalizeScore(audit?.score)),
    source: "lab",
  };
}

export function extractLabMetrics(psi: PsiResponse): LabMetrics {
  const audits = psi.lighthouseResult.audits;
  const metrics = {} as LabMetrics;
  for (const key of METRIC_ORDER) {
    const { auditId, unit } = METRIC_INFO[key];
    metrics[key] = toLabMetric(audits[auditId], unit);
  }
  return metrics;
}
