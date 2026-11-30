"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { removeMonitor } from "@/app/account/actions";
import { Button } from "@/components/ui/button";

/** Stops monitoring one website. Saved runs stay in History. */
export function RemoveMonitorButton({ url }: { url: string }) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function onClick() {
    setFailed(false);
    startTransition(async () => {
      const result = await removeMonitor(url).catch(() => ({ ok: false }));
      if (!result.ok) setFailed(true);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" variant="outline" size="sm" disabled={pending} onClick={onClick}>
        <Trash2 aria-hidden="true" />
        {pending ? "Removing" : "Remove"}
        <span className="sr-only"> {url}</span>
      </Button>
      {failed && (
        <p role="alert" className="text-xs text-poor">
          Couldn&apos;t remove it. Try again.
        </p>
      )}
    </div>
  );
}
