"use client";

import { useEffect, useRef } from "react";
import type { PsiResponse } from "@/lib/pagespeed/schema";
import { createHistoryEntry, historyKey } from "@/lib/report/history";
import { saveHistory } from "@/lib/report/history-store";
import type { Strategy } from "@/lib/website-url";

/** Saves a successful report to this browser's history after mount. Renders nothing. */
export function SaveToHistory({ url, strategy, snapshot }: { url: string; strategy: Strategy; snapshot: PsiResponse }) {
  const saved = useRef<string | null>(null);

  useEffect(() => {
    const entry = createHistoryEntry(
      { url, strategy, snapshot },
      { id: crypto.randomUUID(), savedAt: new Date().toISOString() },
    );
    const key = historyKey(entry);
    if (saved.current === key) return;
    saved.current = key;
    void saveHistory(entry);
  }, [url, strategy, snapshot]);

  return null;
}
