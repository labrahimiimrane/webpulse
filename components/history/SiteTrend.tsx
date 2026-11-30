"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FlaskConical, LineChart, RotateCw } from "lucide-react";
import { DeviceLabel } from "@/components/report/DeviceLabel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatAnalysisDate } from "@/lib/report/format";
import type { HistoryEntry } from "@/lib/report/history";
import { formatMetricValue, METRIC_INFO, METRIC_ORDER, type MetricKey } from "@/lib/report/metrics";
import { CATEGORY_LABEL, CATEGORY_ORDER, type CategoryKey } from "@/lib/report/scores";
import { buildTrend, summarizeTrend, type Change, type TrendRow } from "@/lib/report/trends";
import { buildReportHref, type Strategy } from "@/lib/website-url";
import { HistoryMessage, HistoryUnavailable } from "./HistoryStates";
import { useHistorySource } from "./useHistorySource";

type State = { status: "loading" } | { status: "unavailable" } | { status: "ready"; runs: HistoryEntry[] };

const CHANGE_COLOR: Record<NonNullable<Change>["direction"], string> = {
  better: "text-good",
  worse: "text-poor",
  same: "text-muted-foreground",
};

function changeText(change: NonNullable<Change>, amount: string): string {
  return change.direction === "same" ? "no change" : `${change.direction} by ${amount}`;
}

function ChangeLine({ change, amount }: { change: Change; amount: (n: number) => string }) {
  if (!change) return null;
  return (
    <span className={cn("block text-xs font-medium", CHANGE_COLOR[change.direction])}>
      {changeText(change, amount(change.amount))}
    </span>
  );
}

const points = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;

function BackToHistory() {
  return (
    <Link href="/history" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
      <ArrowLeft className="size-4" aria-hidden="true" />
      All saved analyses
    </Link>
  );
}

function RecheckNow({ url, strategy }: { url: string; strategy: Strategy }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <Button asChild size="sm">
        {/* prefetch={false}: every /report request runs a real PageSpeed analysis. */}
        <Link href={buildReportHref(url, strategy)} prefetch={false}>
          <RotateCw aria-hidden="true" />
          Re-check now
        </Link>
      </Button>
      <p className="text-xs text-muted-foreground">
        A result from the last 10 minutes is reused and doesn&apos;t add a new run.
      </p>
    </div>
  );
}

function Summary({ rows }: { rows: TrendRow[] }) {
  const summary = summarizeTrend(rows);
  const since = formatAnalysisDate(rows[0].analyzedAt) ?? "the first saved run";
  return (
    <ul className="mb-6 grid gap-1 text-sm">
      {CATEGORY_ORDER.map((key) => {
        const change = summary[key];
        const label = CATEGORY_LABEL[key];
        let text: string;
        if (!change) text = `${label} couldn't be compared (a score is unavailable).`;
        else if (change.direction === "same") text = `${label} unchanged since ${since}.`;
        else text = `${label} ${change.direction === "better" ? "up" : "down"} ${points(change.amount)} since ${since}.`;
        return (
          <li key={key} className={cn(change ? CHANGE_COLOR[change.direction] : "text-muted-foreground")}>
            {text}
          </li>
        );
      })}
    </ul>
  );
}

function ScoreCell({ row, k }: { row: TrendRow; k: CategoryKey }) {
  const v = row.scores[k];
  return (
    <td className="px-3 py-2 align-top whitespace-nowrap">
      <span className="font-mono">{v.display ?? "unavailable"}</span>
      <ChangeLine change={v.change} amount={points} />
    </td>
  );
}

function MetricCell({ row, k }: { row: TrendRow; k: MetricKey }) {
  const v = row.metrics[k];
  return (
    <td className="px-3 py-2 align-top whitespace-nowrap">
      <span className="font-mono">{v.display ?? "unavailable"}</span>
      <ChangeLine change={v.change} amount={(n) => formatMetricValue(n, METRIC_INFO[k].unit)} />
    </td>
  );
}

function RunsTable({ rows, url }: { rows: TrendRow[]; url: string }) {
  return (
    <div
      role="region"
      aria-label={`Saved runs for ${url}`}
      tabIndex={0}
      className="overflow-x-auto rounded-md border focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <table className="w-full border-collapse text-sm">
        <thead className="bg-muted text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-medium">Run</th>
            {CATEGORY_ORDER.map((k) => (
              <th key={k} scope="col" className="px-3 py-2 text-left font-medium whitespace-nowrap">
                {CATEGORY_LABEL[k]}
              </th>
            ))}
            {METRIC_ORDER.map((k) => (
              <th key={k} scope="col" className="px-3 py-2 text-left font-medium">
                <abbr title={METRIC_INFO[k].name} className="no-underline">
                  {METRIC_INFO[k].short}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t">
              <th scope="row" className="px-3 py-2 text-left align-top font-normal whitespace-nowrap">
                <Link
                  href={`/history?id=${encodeURIComponent(row.id)}`}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {formatAnalysisDate(row.analyzedAt) ?? "Saved run"}
                </Link>
              </th>
              {CATEGORY_ORDER.map((k) => (
                <ScoreCell key={k} row={row} k={k} />
              ))}
              {METRIC_ORDER.map((k) => (
                <MetricCell key={k} row={row} k={k} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Performance over time for one website + device, from saved runs (account or this browser). */
export function SiteTrend({ url, strategy }: { url: string; strategy: Strategy }) {
  const source = useHistorySource();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    if (!source) return;
    let cancelled = false;
    void source.list().then((result) => {
      if (cancelled) return;
      if (!result.ok) setState({ status: "unavailable" });
      else setState({ status: "ready", runs: result.value.filter((e) => e.url === url && e.strategy === strategy) });
    });
    return () => {
      cancelled = true;
    };
  }, [url, strategy, source]);

  if (!source || state.status === "loading") return <p className="text-sm text-muted-foreground">Loading trend…</p>;
  if (state.status === "unavailable") return <HistoryUnavailable source={source.kind} />;

  const rows = buildTrend(state.runs);
  if (rows.length === 0) {
    return (
      <div className="grid gap-4">
        <HistoryMessage icon={LineChart} title="No saved runs for this website and device">
          Analyze it to start a trend.
        </HistoryMessage>
        <RecheckNow url={url} strategy={strategy} />
        <BackToHistory />
      </div>
    );
  }

  const first = formatAnalysisDate(rows[0].analyzedAt);
  const latest = formatAnalysisDate(rows[rows.length - 1].analyzedAt);
  return (
    <>
      <div className="mb-5">
        <BackToHistory />
      </div>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-xs text-muted-foreground">Performance trend</p>
          <h1 className="mt-1 font-mono text-xl font-semibold tracking-tight break-all sm:text-2xl">{url}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <DeviceLabel strategy={strategy} />
            <span>
              {rows.length} saved {rows.length === 1 ? "run" : "runs"}
            </span>
            {first && latest && <span>{rows.length === 1 ? first : `${first} to ${latest}`}</span>}
          </p>
        </div>
        <RecheckNow url={url} strategy={strategy} />
      </header>

      {rows.length === 1 ? (
        <p className="mb-6 text-sm text-muted-foreground">Run it again to start a trend.</p>
      ) : (
        <Summary rows={rows} />
      )}

      <section aria-labelledby="trend-runs-heading">
        <h2 id="trend-runs-heading" className="mb-3 flex flex-wrap items-center gap-3 text-lg font-semibold tracking-tight">
          Saved runs
          <Badge variant="outline" className="gap-1 border-border bg-lab-soft text-lab">
            <FlaskConical aria-hidden="true" />
            Lab data
          </Badge>
        </h2>
        <Card className="gap-0 p-0 ring-0">
          <RunsTable rows={rows} url={url} />
        </Card>
      </section>
    </>
  );
}
