// Deterministic display formatting for report metadata. Pure and client-safe.

const ANALYSIS_DATE = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

/** ISO timestamp -> "Nov 26, 2026, 2:32 PM UTC"; null when it doesn't parse. */
export function formatAnalysisDate(iso: string): string | null {
  if (!iso.trim()) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `${ANALYSIS_DATE.format(date)} UTC`;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** "just now" / "N minutes ago" / "N hours ago"; null when the timestamp is invalid or in the future. */
export function formatAnalysisAge(fetchTimeIso: string, nowMs: number): string | null {
  if (!fetchTimeIso.trim()) return null;
  const at = new Date(fetchTimeIso).getTime();
  if (Number.isNaN(at) || !Number.isFinite(nowMs)) return null;
  const elapsed = nowMs - at;
  if (elapsed < 0) return null;
  if (elapsed < MINUTE_MS) return "just now";
  if (elapsed < HOUR_MS) {
    const minutes = Math.floor(elapsed / MINUTE_MS);
    return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  }
  const hours = Math.floor(elapsed / HOUR_MS);
  return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
}
