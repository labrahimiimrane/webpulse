// Real-user field data (Chrome UX Report via PSI loadingExperience).
// Pure and client-safe: no server-only imports.
import { z } from "zod";
import type { PsiResponse } from "@/lib/pagespeed/schema";
import { formatMetricValue, type Metric, type MetricUnit } from "./metrics";
import type { Rating } from "./scores";

export type FieldMetricKey = "lcp" | "inp" | "cls" | "fcp" | "ttfb";
/** 0-1 proportions of visits in each bucket. */
export type Distribution = { good: number; needsImprovement: number; poor: number };
export type FieldMetric = Metric & { source: "field"; distribution: Distribution | null };
export type FieldScope = "url" | "origin";
export type FieldAssessment = "passed" | "failed" | "not-assessed";
export type FieldData = {
  scope: FieldScope;
  assessment: FieldAssessment;
  /** Only metrics PSI returned. */
  metrics: Partial<Record<FieldMetricKey, FieldMetric>>;
};

export const FIELD_METRIC_INFO: Record<
  FieldMetricKey,
  { psiKey: string; short: string; name: string; core: boolean; unit: MetricUnit; scale: number }
> = {
  lcp: { psiKey: "LARGEST_CONTENTFUL_PAINT_MS", short: "LCP", name: "Largest Contentful Paint", core: true, unit: "seconds", scale: 1 },
  inp: { psiKey: "INTERACTION_TO_NEXT_PAINT", short: "INP", name: "Interaction to Next Paint", core: true, unit: "ms", scale: 1 },
  cls: { psiKey: "CUMULATIVE_LAYOUT_SHIFT_SCORE", short: "CLS", name: "Cumulative Layout Shift", core: true, unit: "unitless", scale: 100 },
  fcp: { psiKey: "FIRST_CONTENTFUL_PAINT_MS", short: "FCP", name: "First Contentful Paint", core: false, unit: "seconds", scale: 1 },
  ttfb: { psiKey: "EXPERIMENTAL_TIME_TO_FIRST_BYTE", short: "TTFB", name: "Time to First Byte", core: false, unit: "seconds", scale: 1 },
};

export const FIELD_METRIC_ORDER: readonly FieldMetricKey[] = ["lcp", "inp", "cls", "fcp", "ttfb"];

// Local, loose schema: a malformed field block yields "no field data", never a failed analysis.
const bucketSchema = z.looseObject({ proportion: z.number() });
const psiFieldMetricSchema = z.looseObject({
  percentile: z.unknown(),
  category: z.unknown().optional(),
  distributions: z.unknown().optional(),
});
const loadingExperienceSchema = z.looseObject({
  origin_fallback: z.boolean().optional(),
  metrics: z.record(z.string(), z.unknown()),
});

const CATEGORY_RATING: Record<string, Rating> = {
  FAST: "good",
  AVERAGE: "needs-improvement",
  SLOW: "poor",
};

function toDistribution(raw: unknown): Distribution | null {
  const parsed = z.array(bucketSchema).length(3).safeParse(raw);
  if (!parsed.success) return null;
  const [good, needsImprovement, poor] = parsed.data.map((b) => b.proportion);
  if (![good, needsImprovement, poor].every(Number.isFinite)) return null;
  return { good, needsImprovement, poor };
}

function toFieldMetric(raw: unknown, key: FieldMetricKey): FieldMetric | null {
  const parsed = psiFieldMetricSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { percentile, category, distributions } = parsed.data;
  if (typeof percentile !== "number" || !Number.isFinite(percentile) || percentile < 0) return null;
  const info = FIELD_METRIC_INFO[key];
  const value = percentile / info.scale;
  return {
    value,
    displayValue: formatMetricValue(value, info.unit),
    rating: (typeof category === "string" && CATEGORY_RATING[category]) || "unavailable",
    source: "field",
    distribution: toDistribution(distributions),
  };
}

/** Pass/fail from PSI's core-metric categories (never from re-derived thresholds). */
export function assessCoreWebVitals(metrics: FieldData["metrics"]): FieldAssessment {
  const core = [metrics.lcp, metrics.inp, metrics.cls];
  if (core.some((m) => m && (m.rating === "needs-improvement" || m.rating === "poor"))) return "failed";
  const lcpAndClsGood = metrics.lcp?.rating === "good" && metrics.cls?.rating === "good";
  const inpOk = !metrics.inp || metrics.inp.rating === "good";
  return lcpAndClsGood && inpOk ? "passed" : "not-assessed";
}

export function extractFieldData(psi: PsiResponse): FieldData | null {
  const parsed = loadingExperienceSchema.safeParse(psi.loadingExperience);
  if (!parsed.success) return null;

  const metrics: FieldData["metrics"] = {};
  for (const key of FIELD_METRIC_ORDER) {
    const metric = toFieldMetric(parsed.data.metrics[FIELD_METRIC_INFO[key].psiKey], key);
    if (metric) metrics[key] = metric;
  }
  if (Object.keys(metrics).length === 0) return null;

  return {
    scope: parsed.data.origin_fallback === true ? "origin" : "url",
    assessment: assessCoreWebVitals(metrics),
    metrics,
  };
}
