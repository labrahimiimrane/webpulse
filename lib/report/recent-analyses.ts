// This tab's recent successful reports, kept in sessionStorage. Pure and client-safe: stored
// data is untrusted, so parsing is strict and every URL is re-validated.
import { parseWebsiteUrl, type Strategy } from "@/lib/website-url";

/** `analyzedAt` is the PSI `fetchTime` ISO string. */
export type RecentAnalysis = { url: string; strategy: Strategy; analyzedAt: string };

export const RECENT_ANALYSES_KEY = "webpulse:recent-analyses";
/** Same-tab change event; the browser's `storage` event only fires in other tabs. */
export const RECENT_ANALYSES_EVENT = "webpulse:recent-analyses";
export const RECENT_ANALYSES_LIMIT = 5;

const VERSION = 1;

function parseItem(item: unknown): RecentAnalysis | null {
  if (typeof item !== "object" || item === null) return null;
  const { url, strategy, analyzedAt } = item as Record<string, unknown>;
  if (typeof url !== "string" || typeof analyzedAt !== "string") return null;
  if (strategy !== "mobile" && strategy !== "desktop") return null;
  if (Number.isNaN(new Date(analyzedAt).getTime())) return null;
  const parsed = parseWebsiteUrl(url);
  if (!parsed.ok) return null;
  return { url: parsed.url, strategy, analyzedAt };
}

export function parseRecentAnalyses(raw: string | null): RecentAnalysis[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (typeof data !== "object" || data === null) return [];
  const { v, items } = data as Record<string, unknown>;
  if (v !== VERSION || !Array.isArray(items)) return [];
  const result: RecentAnalysis[] = [];
  for (const item of items) {
    const entry = parseItem(item);
    if (entry) result.push(entry);
    if (result.length === RECENT_ANALYSES_LIMIT) break;
  }
  return result;
}

function sameReport(a: { url: string; strategy: Strategy }, b: { url: string; strategy: Strategy }): boolean {
  return a.url === b.url && a.strategy === b.strategy;
}

/** Prepends `entry`, drops any older entry for the same URL + device, and caps the list. */
export function addRecentAnalysis(list: RecentAnalysis[], entry: RecentAnalysis): RecentAnalysis[] {
  return [entry, ...list.filter((item) => !sameReport(item, entry))].slice(0, RECENT_ANALYSES_LIMIT);
}

export function serializeRecentAnalyses(list: RecentAnalysis[]): string {
  return JSON.stringify({ v: VERSION, items: list });
}

export function otherRecentAnalyses(
  list: RecentAnalysis[],
  current: { url: string; strategy: Strategy }
): RecentAnalysis[] {
  return list.filter((item) => !sameReport(item, current));
}
