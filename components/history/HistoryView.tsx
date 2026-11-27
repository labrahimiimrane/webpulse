"use client";

import { useSearchParams } from "next/navigation";
import { HistoryList } from "./HistoryList";
import { SavedReport } from "./SavedReport";

/** `/history` shows the list; `/history?id=<entry id>` shows that saved analysis. */
export function HistoryView() {
  const id = useSearchParams().get("id");
  if (id) return <SavedReport key={id} id={id} />;
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">History</h1>
      <p className="mb-6 text-sm text-muted-foreground">Your last 20 analyses in this browser, newest first.</p>
      <HistoryList />
    </>
  );
}
