"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import type { PsiResponse } from "@/lib/pagespeed/schema";
import { createHistoryEntry, historyKey, shouldSaveToBrowser } from "@/lib/report/history";
import { saveHistory } from "@/lib/report/history-store";
import type { Strategy } from "@/lib/website-url";

/**
 * Saves a successful report to this browser's history after mount, but only when signed out:
 * signed-in analyses go to the account on the server, and stay out of a shared browser.
 * Waits until Clerk knows the session. Renders nothing.
 */
export function SaveToHistory({ url, strategy, snapshot }: { url: string; strategy: Strategy; snapshot: PsiResponse }) {
  const { isLoaded, isSignedIn } = useAuth();
  const saved = useRef<string | null>(null);

  useEffect(() => {
    const entry = createHistoryEntry(
      { url, strategy, snapshot },
      { id: crypto.randomUUID(), savedAt: new Date().toISOString() },
    );
    const key = historyKey(entry);
    if (!shouldSaveToBrowser({ isLoaded, isSignedIn }, key, saved.current)) return;
    saved.current = key;
    void saveHistory(entry);
  }, [isLoaded, isSignedIn, url, strategy, snapshot]);

  return null;
}
