"use client";

import { useState, useTransition } from "react";
import { Ban } from "lucide-react";
import { revokeShareLink } from "@/app/account/share-actions";
import { CopyLinkField } from "@/components/history/CopyLinkField";
import { DeviceLabel } from "@/components/report/DeviceLabel";
import { Button } from "@/components/ui/button";
import { formatAnalysisDate } from "@/lib/report/format";
import type { ShareListItem } from "@/lib/workspace/shares";

/** One active share link: what it shows, when it expires, Copy and Revoke (after confirming). */
export function SharedLinkRow({ link }: { link: ShareListItem }) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function onRevoke() {
    if (!window.confirm(`Revoke the share link for ${link.url}? Anyone who has it will no longer be able to open it.`)) return;
    setFailed(false);
    startTransition(async () => {
      const result = await revokeShareLink(link.id).catch(() => ({ ok: false }));
      if (!result.ok) setFailed(true);
    });
  }

  return (
    <li className="space-y-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="font-mono text-sm break-all">{link.url}</p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <DeviceLabel strategy={link.strategy} />
            <span>Analysis from {formatAnalysisDate(link.analyzedAt) ?? "an earlier run"}</span>
            <span>Expires {formatAnalysisDate(link.expiresAt) ?? "later"}</span>
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={onRevoke}>
          <Ban aria-hidden="true" />
          {pending ? "Revoking" : "Revoke"}
          <span className="sr-only"> share link for {link.url}</span>
        </Button>
      </div>
      <CopyLinkField id={`shared-link-${link.id}`} path={link.path} label={`Share link for ${link.url}`} />
      {failed && (
        <p role="alert" className="text-xs text-poor">
          Couldn&apos;t revoke it. Try again.
        </p>
      )}
    </li>
  );
}
