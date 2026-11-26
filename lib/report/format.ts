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
