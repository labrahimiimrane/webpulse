import { CircleAlert, CircleCheck, Clock } from "lucide-react";
import { DeviceLabel } from "@/components/report/DeviceLabel";
import { Card } from "@/components/ui/card";
import type { PageSpeedErrorKind } from "@/lib/pagespeed/client";
import { getErrorCopy } from "@/lib/pagespeed/error-copy";
import { formatAnalysisDate } from "@/lib/report/format";
import { MONITOR_SITE_LIMIT } from "@/lib/report/history";
import { listMonitors, type MonitorView } from "@/lib/workspace/monitors";
import { AddMonitorForm } from "./AddMonitorForm";
import { RemoveMonitorButton } from "./RemoveMonitorButton";

const ERROR_KINDS = new Set<string>(["invalid_url", "not_configured", "timeout", "rate_limited", "unreachable", "upstream", "invalid_response"]);

function LastCheck({ monitor }: { monitor: MonitorView }) {
  if (!monitor.lastRunAt || !monitor.lastStatus) {
    return (
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <Clock className="size-3.5" aria-hidden="true" />
        Not checked yet
      </span>
    );
  }
  const when = formatAnalysisDate(monitor.lastRunAt) ?? "recently";
  if (monitor.lastStatus === "ok") {
    return (
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <CircleCheck className="size-3.5 text-good" aria-hidden="true" />
        Checked {when}
      </span>
    );
  }
  const reason =
    monitor.lastErrorKind && ERROR_KINDS.has(monitor.lastErrorKind)
      ? getErrorCopy(monitor.lastErrorKind as PageSpeedErrorKind).title
      : "The check didn't finish";
  return (
    <span className="inline-flex items-center gap-1 text-poor">
      <CircleAlert className="size-3.5" aria-hidden="true" />
      Check failed {when}: {reason}
    </span>
  );
}

/** The signed-in user's monitored websites. Rendered on /account, which requires a session. */
export async function MonitorsSection({ userId }: { userId: string }) {
  let monitors: MonitorView[] | null;
  try {
    monitors = await listMonitors(userId);
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
    console.error(`Monitored websites failed to load (code: ${code}).`);
    monitors = null;
  }

  const sites = new Map<string, MonitorView[]>();
  for (const monitor of monitors ?? []) sites.set(monitor.url, [...(sites.get(monitor.url) ?? []), monitor]);
  const atLimit = sites.size >= MONITOR_SITE_LIMIT;

  return (
    <Card role="region" className="gap-4 p-6" aria-labelledby="monitoring-heading">
      <div>
        <h2 id="monitoring-heading" className="text-lg font-semibold tracking-tight">
          Monitored websites
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          WebPulse re-checks these once a day and saves each result to your history, so their trends fill in on
          their own. Up to {MONITOR_SITE_LIMIT} websites.
        </p>
      </div>

      {monitors === null ? (
        <p role="alert" className="text-sm text-poor">
          Your monitored websites couldn&apos;t be loaded. Try again in a moment.
        </p>
      ) : sites.size === 0 ? (
        <p className="text-sm text-muted-foreground">You aren&apos;t monitoring any websites yet.</p>
      ) : (
        <ul className="grid gap-3">
          {[...sites].map(([url, devices]) => (
            <li key={url} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="font-mono text-sm break-all">{url}</p>
                <ul className="space-y-1 text-xs">
                  {devices.map((monitor) => (
                    <li key={monitor.strategy} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <DeviceLabel strategy={monitor.strategy} />
                      <LastCheck monitor={monitor} />
                    </li>
                  ))}
                </ul>
              </div>
              <RemoveMonitorButton url={url} />
            </li>
          ))}
        </ul>
      )}

      {monitors !== null && (
        <>
          {atLimit && (
            <p className="text-sm text-muted-foreground">
              You&apos;re monitoring {MONITOR_SITE_LIMIT} websites. Remove one to add another, or add the other device to
              one of them.
            </p>
          )}
          <AddMonitorForm />
        </>
      )}
    </Card>
  );
}
