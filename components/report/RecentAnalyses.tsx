"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronDown, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatAnalysisDate } from "@/lib/report/format";
import {
  otherRecentAnalyses,
  parseRecentAnalyses,
  RECENT_ANALYSES_EVENT,
  RECENT_ANALYSES_KEY,
  serializeRecentAnalyses,
  type RecentAnalysis,
} from "@/lib/report/recent-analyses";
import { buildReportHref, type Strategy } from "@/lib/website-url";
import { DeviceLabel } from "./DeviceLabel";

// Storage can be unavailable or throw on access (Safari private mode, blocked site data), so
// every access is wrapped. A failure means "no list", never a broken report.

export function readRecentAnalysesRaw(): string | null {
  try {
    return window.sessionStorage.getItem(RECENT_ANALYSES_KEY);
  } catch {
    return null;
  }
}

/** Writes the list (or removes it when empty) and notifies this tab's readers. */
export function writeRecentAnalyses(list: RecentAnalysis[]): void {
  try {
    if (list.length === 0) window.sessionStorage.removeItem(RECENT_ANALYSES_KEY);
    else window.sessionStorage.setItem(RECENT_ANALYSES_KEY, serializeRecentAnalyses(list));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(RECENT_ANALYSES_EVENT));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(RECENT_ANALYSES_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(RECENT_ANALYSES_EVENT, onChange);
  };
}

const getServerSnapshot = () => null;

/** This tab's other recent reports. Renders nothing on the server or when the list is empty. */
export function RecentAnalyses({ currentUrl, strategy }: { currentUrl: string; strategy: Strategy }) {
  const raw = useSyncExternalStore(subscribe, readRecentAnalysesRaw, getServerSnapshot);
  const others = useMemo(
    () => otherRecentAnalyses(parseRecentAnalyses(raw), { url: currentUrl, strategy }),
    [raw, currentUrl, strategy]
  );

  if (others.length === 0) return null;

  return (
    <details className="group w-full max-w-xl rounded-md border bg-card text-sm sm:w-auto">
      <summary className="flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-md px-2.5 font-medium select-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <History className="size-4 text-muted-foreground" aria-hidden="true" />
        Recent analyses ({others.length})
        <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t px-2.5 py-2">
        <ul className="flex flex-col gap-1">
          {others.map((item) => {
            const date = formatAnalysisDate(item.analyzedAt);
            return (
              <li key={`${item.strategy}:${item.url}`}>
                <Link
                  href={buildReportHref(item.url, item.strategy)}
                  prefetch={false}
                  className="flex flex-col gap-0.5 rounded-sm px-1.5 py-1 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span className="font-mono text-xs break-all">{item.url}</span>
                  <span className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                    <DeviceLabel strategy={item.strategy} />
                    {date && <time dateTime={item.analyzedAt}>{date}</time>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Button type="button" variant="ghost" size="sm" className="mt-1" onClick={() => writeRecentAnalyses([])}>
          Clear list
        </Button>
      </div>
    </details>
  );
}
