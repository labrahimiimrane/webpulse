"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { LoaderCircle, Share2 } from "lucide-react";
import { createShareLink, type ShareLinkResult } from "@/app/history/share-actions";
import { Button } from "@/components/ui/button";
import { formatAnalysisDate } from "@/lib/report/format";
import { SHARE_DAYS, SHARE_MESSAGES } from "@/lib/workspace/share-view";
import { CopyLinkField } from "./CopyLinkField";

/** Creates a read-only share link for one saved account analysis and shows it with Copy. */
export function ShareReportButton({ analysisId }: { analysisId: string }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ShareLinkResult | null>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (result && !result.ok) errorRef.current?.focus();
  }, [result]);

  function onShare() {
    startTransition(async () => {
      setResult(await createShareLink(analysisId).catch(() => ({ ok: false as const, message: SHARE_MESSAGES.unexpected })));
    });
  }

  return (
    <div className="w-full space-y-2 print:hidden">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={onShare}>
          {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Share2 aria-hidden="true" />}
          {pending ? "Creating link" : "Share"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Anyone with the link can view this report for {SHARE_DAYS} days. You can revoke it on your Account page.
        </p>
      </div>
      {result?.ok && (
        <div className="space-y-1">
          <CopyLinkField id={`share-link-${analysisId}`} path={result.path} label="Share link" />
          <p className="text-xs text-muted-foreground" aria-live="polite">
            Link created. It expires on {formatAnalysisDate(result.expiresAt) ?? "a date in 30 days"}.
          </p>
        </div>
      )}
      {result && !result.ok && (
        <p ref={errorRef} role="alert" tabIndex={-1} className="text-sm text-poor outline-none">
          {result.message}
        </p>
      )}
    </div>
  );
}
