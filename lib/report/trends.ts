// Performance over time for one website + device, derived from saved history. Pure and
// client-safe. Unavailable values never become 0: they produce no change at all.
import type { HistoryEntry } from "./history";
import { extractLabMetrics, METRIC_ORDER, type MetricKey } from "./metrics";
import { CATEGORY_ORDER, extractCategoryScores, type CategoryKey } from "./scores";
import type { Strategy } from "@/lib/website-url";

export type ChangeDirection = "better" | "worse" | "same";
/** `amount` is the absolute difference: score points, or the metric's native unit. */
export type Change = { direction: ChangeDirection; amount: number } | null;

export type TrendValue = { value: number | null; display: string | null; change: Change };

export type TrendRow = {
  id: string;
  analyzedAt: string;
  scores: Record<CategoryKey, TrendValue>;
  metrics: Record<MetricKey, TrendValue>;
};

export type SiteRuns = { url: string; strategy: Strategy; runs: HistoryEntry[] };

export type TrendSummary = Record<CategoryKey, Change>;

const byAnalyzedAt = (a: HistoryEntry, b: HistoryEntry) =>
  new Date(a.analyzedAt).getTime() - new Date(b.analyzedAt).getTime();

/** One group per URL + device (never mixed), each with runs oldest first. */
export function groupHistoryBySite(entries: HistoryEntry[]): SiteRuns[] {
  const groups = new Map<string, SiteRuns>();
  for (const entry of entries) {
    const key = `${entry.strategy}\n${entry.url}`;
    const group = groups.get(key) ?? { url: entry.url, strategy: entry.strategy, runs: [] };
    group.runs.push(entry);
    groups.set(key, group);
  }
  return [...groups.values()].map((group) => ({ ...group, runs: [...group.runs].sort(byAnalyzedAt) }));
}

/** Scores: higher is better. Lab metrics (times, CLS): lower is better. */
export function compare(previous: number | null, current: number | null, higherIsBetter: boolean): Change {
  if (previous === null || current === null) return null;
  if (current === previous) return { direction: "same", amount: 0 };
  const improved = higherIsBetter ? current > previous : current < previous;
  return { direction: improved ? "better" : "worse", amount: Math.abs(current - previous) };
}

/** Rows oldest first; each value carries its change from the previous run. */
export function buildTrend(runs: HistoryEntry[]): TrendRow[] {
  const rows: TrendRow[] = [];
  for (const entry of [...runs].sort(byAnalyzedAt)) {
    const prev = rows[rows.length - 1];
    const scores = extractCategoryScores(entry.snapshot);
    const lab = extractLabMetrics(entry.snapshot);
    const scoreValues = {} as Record<CategoryKey, TrendValue>;
    for (const key of CATEGORY_ORDER) {
      const value = scores[key];
      scoreValues[key] = {
        value,
        display: value === null ? null : String(value),
        change: prev ? compare(prev.scores[key].value, value, true) : null,
      };
    }
    const metricValues = {} as Record<MetricKey, TrendValue>;
    for (const key of METRIC_ORDER) {
      const metric = lab[key];
      metricValues[key] = {
        value: metric?.value ?? null,
        display: metric?.displayValue ?? null,
        change: prev ? compare(prev.metrics[key].value, metric?.value ?? null, false) : null,
      };
    }
    rows.push({ id: entry.id, analyzedAt: entry.analyzedAt, scores: scoreValues, metrics: metricValues });
  }
  return rows;
}

/** Latest run against the first, per category. All null with fewer than two runs. */
export function summarizeTrend(rows: TrendRow[]): TrendSummary {
  const summary = {} as TrendSummary;
  const first = rows[0];
  const latest = rows[rows.length - 1];
  for (const key of CATEGORY_ORDER) {
    summary[key] = rows.length < 2 ? null : compare(first.scores[key].value, latest.scores[key].value, true);
  }
  return summary;
}
