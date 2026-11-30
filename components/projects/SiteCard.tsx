import Link from "next/link";
import { CalendarClock, LineChart, Play } from "lucide-react";
import { DeviceLabel } from "@/components/report/DeviceLabel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatAnalysisDate } from "@/lib/report/format";
import { CATEGORY_LABEL, CATEGORY_ORDER, scoreRating, type Rating } from "@/lib/report/scores";
import { buildReportHref, type Strategy } from "@/lib/website-url";
import type { SiteView } from "@/lib/workspace/project-view";
import { RemoveSiteButton } from "./RemoveSiteButton";

const SCORE_COLOR: Record<Rating, string> = {
  good: "text-good",
  "needs-improvement": "text-ni",
  poor: "text-poor",
  unavailable: "text-muted-foreground",
};

function DeviceRow({ url, strategy, view }: { url: string; strategy: Strategy; view: SiteView["devices"][Strategy] }) {
  const { latest, runs } = view;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
      <div className="min-w-0 space-y-1">
        <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
          <DeviceLabel strategy={strategy} />
          {latest ? (
            <time dateTime={latest.analyzedAt}>{formatAnalysisDate(latest.analyzedAt) ?? "Earlier run"}</time>
          ) : (
            <span>Not analyzed yet</span>
          )}
        </p>
        {latest && (
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {CATEGORY_ORDER.map((key) => {
              const score = latest.scores[key];
              return (
                <div key={key} className="flex gap-1">
                  <dt>{CATEGORY_LABEL[key]}</dt>
                  <dd className={`font-mono font-medium ${SCORE_COLOR[scoreRating(score)]}`}>{score ?? "unavailable"}</dd>
                </div>
              );
            })}
          </dl>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {latest && (
          <Button asChild variant="outline" size="sm">
            <Link href={`/history?id=${encodeURIComponent(latest.id)}`}>
              Open
              <span className="sr-only"> latest {strategy} report for {url}</span>
            </Link>
          </Button>
        )}
        {runs >= 2 && (
          <Button asChild variant="outline" size="sm">
            <Link href={`/history?site=${encodeURIComponent(url)}&strategy=${strategy}`}>
              <LineChart aria-hidden="true" />
              Trend ({runs})
              <span className="sr-only"> for {url} on {strategy}</span>
            </Link>
          </Button>
        )}
        <Button asChild size="sm">
          {/* prefetch={false}: every /report request runs a real PageSpeed analysis. */}
          <Link href={buildReportHref(url, strategy)} prefetch={false}>
            <Play aria-hidden="true" />
            Analyze now
            <span className="sr-only"> {url} on {strategy}</span>
          </Link>
        </Button>
      </div>
    </div>
  );
}

/** One website in a project: latest saved scores per device, links, and monitoring status. */
export function SiteCard({ projectId, view, monitored }: { projectId: string; view: SiteView; monitored: Strategy[] }) {
  return (
    <li className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <p className="font-mono text-sm break-all">{view.url}</p>
          {monitored.length > 0 ? (
            <Badge variant="outline" className="gap-1">
              <CalendarClock aria-hidden="true" />
              Monitored daily ({monitored.map((s) => (s === "mobile" ? "Mobile" : "Desktop")).join(", ")})
            </Badge>
          ) : (
            <Link href="/account#monitoring-heading" className="text-xs font-medium text-primary underline-offset-4 hover:underline">
              Monitor on Account
            </Link>
          )}
        </div>
        <RemoveSiteButton projectId={projectId} url={view.url} />
      </div>
      <DeviceRow url={view.url} strategy="mobile" view={view.devices.mobile} />
      <DeviceRow url={view.url} strategy="desktop" view={view.devices.desktop} />
    </li>
  );
}
