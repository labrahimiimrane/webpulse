"use client";

import { useEffect, useRef } from "react";
import { addRecentAnalysis, parseRecentAnalyses } from "@/lib/report/recent-analyses";
import type { Strategy } from "@/lib/website-url";
import { readRecentAnalysesRaw, writeRecentAnalyses } from "./RecentAnalyses";

/** Records a successful report in this tab's recent list. Renders nothing. */
export function RecordAnalysis({ url, strategy, analyzedAt }: { url: string; strategy: Strategy; analyzedAt: string }) {
  const recorded = useRef<string | null>(null);

  useEffect(() => {
    const key = `${strategy}\n${url}\n${analyzedAt}`;
    if (recorded.current === key) return;
    recorded.current = key;
    writeRecentAnalyses(addRecentAnalysis(parseRecentAnalyses(readRecentAnalysesRaw()), { url, strategy, analyzedAt }));
  }, [url, strategy, analyzedAt]);

  return null;
}
