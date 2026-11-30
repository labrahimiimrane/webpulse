"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { LineChart } from "lucide-react";
import { parseWebsiteUrl } from "@/lib/website-url";
import { HistoryList } from "./HistoryList";
import { HistoryMessage } from "./HistoryStates";
import { SavedReport } from "./SavedReport";
import { SiteTrend } from "./SiteTrend";
import { useHistorySource } from "./useHistorySource";

/**
 * `/history` shows the list; `?id=<entry id>` one saved analysis (takes precedence);
 * `?site=<url>&strategy=<mobile|desktop>` that website's trend on that device.
 */
export function HistoryView() {
  const params = useSearchParams();
  const source = useHistorySource();
  const id = params.get("id");
  if (id) return <SavedReport key={id} id={id} />;

  const site = params.get("site");
  if (site !== null) {
    const parsed = parseWebsiteUrl(site);
    const strategy = params.get("strategy");
    if (!parsed.ok || (strategy !== "mobile" && strategy !== "desktop")) {
      return (
        <div className="grid gap-4">
          <HistoryMessage icon={LineChart} title="No saved runs for this website and device">
            This trend link isn&apos;t valid.{" "}
            <Link href="/history" className="font-medium text-primary underline-offset-4 hover:underline">
              All saved analyses
            </Link>
          </HistoryMessage>
        </div>
      );
    }
    return <SiteTrend key={`${strategy}:${parsed.url}`} url={parsed.url} strategy={strategy} />;
  }

  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">History</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        {source
          ? `Your last ${source.limit} analyses ${source.kind === "account" ? "in your account" : "in this browser"}, newest first.`
          : "Your saved analyses, newest first."}
      </p>
      <HistoryList />
    </>
  );
}
