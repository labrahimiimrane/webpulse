// Saved analysis history (browser-local). Pure and client-safe: stored entries are
// untrusted, so every read is validated here before anything renders.
import { psiResponseSchema, type PsiResponse } from "@/lib/pagespeed/schema";
import { parseWebsiteUrl, type Strategy } from "@/lib/website-url";

export const HISTORY_LIMIT = 20;
/** Signed-in accounts keep more: saving past this drops the account's oldest analysis. */
export const ACCOUNT_HISTORY_LIMIT = 50;
/** Scheduled monitor runs kept per website and device, separate from the manual limit. */
export const MONITOR_RUNS_KEPT = 30;
/** Websites one account can monitor (each on mobile, desktop or both). */
export const MONITOR_SITE_LIMIT = 3;
const VERSION = 1;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type HistoryEntry = {
  v: 1;
  id: string;
  url: string;
  strategy: Strategy;
  /** PSI `lighthouseResult.fetchTime`. */
  analyzedAt: string;
  savedAt: string;
  snapshot: PsiResponse;
  /** Account entries only: a scheduled monitor run, or one the user opened. Browser entries omit it (manual). */
  source?: AnalysisSource;
};

export type AnalysisSource = "manual" | "monitor";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function definedOnly<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

/** Keeps only what the report renders; drops screenshots, i18n, timing and unreferenced audits. */
export function toHistorySnapshot(psi: PsiResponse): PsiResponse {
  const lh = psi.lighthouseResult;
  const categories: PsiResponse["lighthouseResult"]["categories"] = {};
  const referenced = new Set<string>();
  for (const [key, category] of Object.entries(lh.categories)) {
    categories[key] = definedOnly({ id: category.id, title: category.title, score: category.score, auditRefs: category.auditRefs });
    if (Array.isArray(category.auditRefs)) {
      for (const ref of category.auditRefs) if (isObject(ref) && typeof ref.id === "string") referenced.add(ref.id);
    }
  }
  const audits: PsiResponse["lighthouseResult"]["audits"] = {};
  for (const [key, audit] of Object.entries(lh.audits)) {
    if (!referenced.has(key)) continue;
    audits[key] = definedOnly({
      id: audit.id,
      title: audit.title,
      description: audit.description,
      score: audit.score,
      scoreDisplayMode: audit.scoreDisplayMode,
      displayValue: audit.displayValue,
      numericValue: audit.numericValue,
      details: audit.details,
    });
  }
  return definedOnly({
    id: psi.id,
    analysisUTCTimestamp: psi.analysisUTCTimestamp,
    loadingExperience: psi.loadingExperience,
    lighthouseResult: definedOnly({
      requestedUrl: lh.requestedUrl,
      finalUrl: lh.finalUrl,
      finalDisplayedUrl: lh.finalDisplayedUrl,
      mainDocumentUrl: lh.mainDocumentUrl,
      lighthouseVersion: lh.lighthouseVersion,
      fetchTime: lh.fetchTime,
      runtimeError: lh.runtimeError,
      categories,
      audits,
    }),
  });
}

export function createHistoryEntry(
  input: { url: string; strategy: Strategy; snapshot: PsiResponse },
  meta: { id: string; savedAt: string },
): HistoryEntry {
  return {
    v: VERSION,
    id: meta.id,
    url: input.url,
    strategy: input.strategy,
    analyzedAt: input.snapshot.lighthouseResult.fetchTime,
    savedAt: meta.savedAt,
    snapshot: input.snapshot,
  };
}

const validDate = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(new Date(value).getTime());

/** The entry when every field checks out, else null. */
export function parseHistoryEntry(value: unknown): HistoryEntry | null {
  if (!isObject(value) || value.v !== VERSION) return null;
  const { id, url, strategy, analyzedAt, savedAt, snapshot, source } = value;
  if (source !== undefined && source !== "manual" && source !== "monitor") return null;
  if (typeof id !== "string" || !UUID.test(id)) return null;
  if (typeof url !== "string") return null;
  const parsedUrl = parseWebsiteUrl(url);
  if (!parsedUrl.ok) return null;
  if (strategy !== "mobile" && strategy !== "desktop") return null;
  if (!validDate(analyzedAt) || !validDate(savedAt)) return null;
  const parsedSnapshot = psiResponseSchema.safeParse(snapshot);
  if (!parsedSnapshot.success || parsedSnapshot.data.lighthouseResult.fetchTime !== analyzedAt) return null;
  const entry: HistoryEntry = { v: VERSION, id, url: parsedUrl.url, strategy, analyzedAt, savedAt, snapshot: parsedSnapshot.data };
  if (source !== undefined) entry.source = source;
  return entry;
}

/** One analysis = URL + device + PSI fetch time; a cached reload of it has the same key. */
export function historyKey(entry: Pick<HistoryEntry, "url" | "strategy" | "analyzedAt">): string {
  return `${entry.strategy}\n${entry.url}\n${entry.analyzedAt}`;
}

export function sortHistory(list: HistoryEntry[]): HistoryEntry[] {
  return [...list].sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
}

/** Newest first, capped at HISTORY_LIMIT. An already-saved analysis keeps its entry (and id). */
export function addHistoryEntry(list: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  const key = historyKey(entry);
  if (list.some((item) => historyKey(item) === key)) return list;
  return [entry, ...list].slice(0, HISTORY_LIMIT);
}

/**
 * Whether SaveToHistory may write this analysis to the browser: only once Clerk has loaded, only
 * signed out (signed-in analyses go to the account and stay out of a shared browser), and once per key.
 */
export function shouldSaveToBrowser(
  auth: { isLoaded: boolean; isSignedIn: boolean | undefined },
  key: string,
  lastSavedKey: string | null,
): boolean {
  return auth.isLoaded && !auth.isSignedIn && key !== lastSavedKey;
}

/**
 * The History list view: every manual analysis, plus only the newest automatic (monitor) run per
 * website and device. Trends keep using the full list. Input and output are newest first.
 */
export function collapseMonitorRuns(entries: HistoryEntry[]): HistoryEntry[] {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (entry.source !== "monitor") return true;
    const key = `${entry.strategy}\n${entry.url}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
