"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Archive, SearchX } from "lucide-react";
import { ReportView } from "@/components/report/ReportView";
import { Card } from "@/components/ui/card";
import { formatAnalysisDate } from "@/lib/report/format";
import type { HistoryEntry } from "@/lib/report/history";
import { HistoryMessage, HistoryUnavailable } from "./HistoryStates";
import { ShareReportButton } from "./ShareReportButton";
import { useHistorySource } from "./useHistorySource";

type State = { status: "loading" } | { status: "unavailable" } | { status: "missing" } | { status: "ready"; entry: HistoryEntry };

function BackToHistory() {
  return (
    <Link
      href="/history"
      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline print:hidden"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      All saved analyses
    </Link>
  );
}

/** One saved analysis, rendered from its stored snapshot. Makes no PageSpeed call. Keyed by id by its parent. */
export function SavedReport({ id }: { id: string }) {
  const source = useHistorySource();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    if (!source) return;
    let cancelled = false;
    void source.get(id).then((result) => {
      if (cancelled) return;
      if (!result.ok) setState({ status: "unavailable" });
      else if (!result.value) setState({ status: "missing" });
      else setState({ status: "ready", entry: result.value });
    });
    return () => {
      cancelled = true;
    };
  }, [id, source]);

  if (!source || state.status === "loading") {
    return <p className="text-sm text-muted-foreground">Loading saved analysis…</p>;
  }
  if (state.status === "unavailable") return <HistoryUnavailable source={source.kind} />;
  if (state.status === "missing") {
    return (
      <div className="grid gap-4">
        {source.kind === "account" ? (
          <HistoryMessage icon={SearchX} title="This saved analysis isn't in your account">
            It may have been deleted, or the link is from someone else&apos;s history.
          </HistoryMessage>
        ) : (
          <HistoryMessage icon={SearchX} title="This saved analysis isn't in this browser's history">
            It may have been deleted, or it was saved in another browser.
          </HistoryMessage>
        )}
        <BackToHistory />
      </div>
    );
  }

  const { entry } = state;
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <BackToHistory />
      </div>
      {/* Only account analyses exist on the server, so only they can be shared. */}
      {source.kind === "account" && (
        <div className="mb-5">
          <ShareReportButton analysisId={entry.id} />
        </div>
      )}
      <Card className="mb-5 flex-row items-start gap-3 bg-muted p-4 text-sm ring-0">
        <Archive className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <p>
          <span className="font-semibold">Saved analysis from {formatAnalysisDate(entry.analyzedAt) ?? "an earlier run"}.</span>{" "}
          Results are from that run.
        </p>
      </Card>
      <ReportView data={entry.snapshot} url={entry.url} strategy={entry.strategy} variant="saved" />
    </>
  );
}
