import { runPageSpeed } from "@/lib/pagespeed/client";
import { toHistorySnapshot } from "@/lib/report/history";
import { isAuthorized } from "@/lib/workspace/cron-auth";
import { listDueMonitors, recordRun } from "@/lib/workspace/monitors";
import { runDueMonitors } from "@/lib/workspace/run-monitors";
import { deleteMonitorRun, saveAnalysis, trimMonitorHistory } from "@/lib/workspace/saved-analyses";

// Vercel Cron calls this once a day (vercel.json). One PageSpeed check can take up to 60 s,
// so new checks stop starting well before the function's limit.
export const maxDuration = 300;
const BUDGET_MS = 200_000;

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  // Without a configured secret, nobody (including Vercel) can run the job.
  if (!secret) return Response.json({}, { status: 503, headers: NO_STORE });
  if (!isAuthorized(request.headers.get("authorization"), secret)) {
    return Response.json({}, { status: 401, headers: NO_STORE });
  }

  const summary = await runDueMonitors(
    {
      listDue: listDueMonitors,
      analyze: (url, strategy) => runPageSpeed(url, strategy),
      save: saveAnalysis,
      record: recordRun,
      discard: deleteMonitorRun,
      trim: trimMonitorHistory,
      toSnapshot: toHistorySnapshot,
      now: () => Date.now(),
    },
    { budgetMs: BUDGET_MS, concurrency: 3 },
  );
  // Counts only: no URLs, user ids or keys.
  console.info(`Monitor run: ${JSON.stringify(summary)}`);
  return Response.json(summary, { headers: NO_STORE });
}
