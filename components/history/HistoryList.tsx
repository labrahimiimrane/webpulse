"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, History, LineChart, Trash2 } from "lucide-react";
import { DeviceLabel } from "@/components/report/DeviceLabel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatAnalysisDate } from "@/lib/report/format";
import { collapseMonitorRuns, type HistoryEntry } from "@/lib/report/history";
import { CATEGORY_LABEL, CATEGORY_ORDER, extractCategoryScores } from "@/lib/report/scores";
import { groupHistoryBySite } from "@/lib/report/trends";
import { HistoryMessage, HistoryUnavailable } from "./HistoryStates";
import { useHistorySource } from "./useHistorySource";

type State = { status: "loading" } | { status: "unavailable" } | { status: "ready"; entries: HistoryEntry[] };

function Scores({ entry }: { entry: HistoryEntry }) {
  const scores = extractCategoryScores(entry.snapshot);
  return (
    <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {CATEGORY_ORDER.map((key) => (
        <div key={key} className="flex gap-1">
          <dt>{CATEGORY_LABEL[key]}</dt>
          <dd className="font-mono font-medium text-foreground">{scores[key] ?? "unavailable"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Saved analyses (the account's when signed in, else this browser's), newest first, with open, delete and clear. */
export function HistoryList() {
  const source = useHistorySource();
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useCallback(() => {
    if (!source) return;
    void source.list().then((result) =>
      setState(result.ok ? { status: "ready", entries: result.value } : { status: "unavailable" }),
    );
  }, [source]);

  useEffect(load, [load]);

  if (!source || state.status === "loading") return <p className="text-sm text-muted-foreground">Loading history…</p>;
  const where = source.kind === "account" ? "your account" : "this browser";

  async function onDelete(id: string) {
    if (!source) return;
    const result = await source.remove(id);
    if (result.ok) load();
    else setState({ status: "unavailable" });
  }

  async function onClear() {
    if (!source || !window.confirm(`Clear all saved analyses from ${where}? This can't be undone.`)) return;
    const result = await source.clear();
    if (result.ok) load();
    else setState({ status: "unavailable" });
  }

  if (state.status === "unavailable") return <HistoryUnavailable source={source.kind} />;
  if (state.entries.length === 0) {
    return (
      <HistoryMessage icon={History} title="No saved analyses yet">
        Every report you open is saved here automatically.{" "}
        <Link href="/" className="font-medium text-primary underline-offset-4 hover:underline">
          Analyze a website
        </Link>
      </HistoryMessage>
    );
  }

  const runCounts = new Map(groupHistoryBySite(state.entries).map((g) => [`${g.strategy}\n${g.url}`, g.runs.length]));

  const hasMonitorRuns = state.entries.some((entry) => entry.source === "monitor");

  return (
    <>
      {hasMonitorRuns && (
        <p className="mb-3 text-sm text-muted-foreground">
          Daily checks for monitored websites show their latest run here. Open Trend to see every run.
        </p>
      )}
      <ul className="grid gap-3">
        {collapseMonitorRuns(state.entries).map((entry) => {
          const date = formatAnalysisDate(entry.analyzedAt);
          const runs = runCounts.get(`${entry.strategy}\n${entry.url}`) ?? 1;
          return (
            <li key={entry.id}>
              <Card className="flex-row flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="font-mono text-sm break-all">{entry.url}</p>
                  <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                    <DeviceLabel strategy={entry.strategy} />
                    {entry.source === "monitor" && (
                      <Badge variant="outline" className="gap-1">
                        <CalendarClock aria-hidden="true" />
                        Automatic
                      </Badge>
                    )}
                    {date && <time dateTime={entry.analyzedAt}>{date}</time>}
                  </p>
                  <Scores entry={entry} />
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link href={`/history?id=${encodeURIComponent(entry.id)}`}>
                      Open
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                  {runs >= 2 && (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/history?site=${encodeURIComponent(entry.url)}&strategy=${entry.strategy}`}>
                        <LineChart aria-hidden="true" />
                        Trend ({runs})
                      </Link>
                    </Button>
                  )}
                  <Button type="button" variant="outline" size="sm" onClick={() => void onDelete(entry.id)}>
                    <Trash2 aria-hidden="true" />
                    Delete
                    <span className="sr-only"> {entry.url}</span>
                  </Button>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {source.kind === "account"
            ? "Saved to your account. Only you can see these."
            : "Saved only in this browser. Clearing site data removes it."}
        </p>
        <Button type="button" variant="ghost" size="sm" onClick={() => void onClear()}>
          Clear history
        </Button>
      </div>
    </>
  );
}
