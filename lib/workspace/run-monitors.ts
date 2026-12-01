import type { PageSpeedErrorKind, PageSpeedResult } from "@/lib/pagespeed/client";
import type { PsiResponse } from "@/lib/pagespeed/schema";
import type { AnalysisSource } from "@/lib/report/history";
import type { Strategy } from "@/lib/website-url";
import type { DueMonitor } from "./monitors";

/** Errors that would fail every remaining check too, so the batch stops instead of spending quota. */
const STOP_KINDS: ReadonlySet<PageSpeedErrorKind> = new Set(["rate_limited", "not_configured"]);

export type RunMonitorsDeps = {
  listDue: (now: Date, limit: number) => Promise<DueMonitor[]>;
  analyze: (url: string, strategy: Strategy) => Promise<PageSpeedResult>;
  save: (
    clerkUserId: string,
    input: { url: string; strategy: Strategy; snapshot: PsiResponse },
    source: AnalysisSource,
  ) => Promise<void>;
  record: (
    monitor: Pick<DueMonitor, "id" | "clerkUserId">,
    outcome: { ok: true } | { ok: false; kind: PageSpeedErrorKind },
    at: Date,
  ) => Promise<boolean>;
  /** Removes a just-saved run whose monitor turned out to be gone (removed, or account deleted). */
  discard: (clerkUserId: string, url: string, strategy: Strategy, analyzedAt: string) => Promise<void>;
  /** Applies monitor retention after a run is kept (never before, so a discarded run costs nothing). */
  trim: (clerkUserId: string, url: string, strategy: Strategy) => Promise<void>;
  toSnapshot: (psi: PsiResponse) => PsiResponse;
  /** Milliseconds since the epoch; injected so tests control time. */
  now: () => number;
};

export type RunMonitorsOptions = {
  /** No new check starts once this much time has passed since the run began. */
  budgetMs: number;
  concurrency?: number;
  /** The most due monitors one run looks at. */
  batchLimit?: number;
};

export type RunSummary = {
  /** Checks started. */
  checked: number;
  /** Checks that saved a new run to History. */
  saved: number;
  /** Checks that failed (PageSpeed error, or the save itself failed). */
  failed: number;
  /** Due monitors not started because of the time budget or an early stop. */
  skipped: number;
  /** True when a rate limit or configuration error stopped the batch. */
  stoppedEarly: boolean;
};

/**
 * Runs the due monitors a few at a time. Each success is saved as a `monitor` run; each
 * failure records only the PageSpeed error kind. If the save itself fails, the monitor is
 * left due (no recordRun), so the next run retries it. If recordRun finds the monitor gone
 * (removed, or its account deleted while the check ran), the saved run is discarded again so
 * nothing is left behind for an account that no longer exists. Retention (trimMonitorHistory)
 * runs only after a run is kept, so a discarded run never deletes an older one.
 */
export async function runDueMonitors(deps: RunMonitorsDeps, options: RunMonitorsOptions): Promise<RunSummary> {
  const start = deps.now();
  const queue = await deps.listDue(new Date(start), options.batchLimit ?? 200);
  const summary: RunSummary = { checked: 0, saved: 0, failed: 0, skipped: 0, stoppedEarly: false };

  const canStart = () => !summary.stoppedEarly && deps.now() - start < options.budgetMs;

  async function worker() {
    for (let monitor = queue.shift(); monitor; monitor = queue.shift()) {
      if (!canStart()) {
        summary.skipped += 1;
        continue;
      }
      summary.checked += 1;
      const result = await deps.analyze(monitor.url, monitor.strategy);
      const at = new Date(deps.now());
      if (!result.ok) {
        summary.failed += 1;
        if (STOP_KINDS.has(result.error.kind)) summary.stoppedEarly = true;
        await deps.record(monitor, { ok: false, kind: result.error.kind }, at).catch(() => {});
        continue;
      }
      try {
        const snapshot = deps.toSnapshot(result.data);
        await deps.save(monitor.clerkUserId, { url: monitor.url, strategy: monitor.strategy, snapshot }, "monitor");
        if (await deps.record(monitor, { ok: true }, at)) {
          summary.saved += 1;
          // A failed trim is retried by the next monitor save; the list queries cap what they show.
          await deps.trim(monitor.clerkUserId, monitor.url, monitor.strategy).catch(() => {});
        } else {
          await deps.discard(monitor.clerkUserId, monitor.url, monitor.strategy, snapshot.lighthouseResult.fetchTime);
        }
      } catch {
        summary.failed += 1;
      }
    }
  }

  const workers = Array.from({ length: Math.max(1, options.concurrency ?? 3) }, () => worker());
  await Promise.all(workers);
  return summary;
}
