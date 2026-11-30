"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { removeProjectSite } from "@/app/projects/actions";
import { Button } from "@/components/ui/button";

/** Takes a website out of this project only. Saved analyses and monitors stay. */
export function RemoveSiteButton({ projectId, url }: { projectId: string; url: string }) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function onClick() {
    setFailed(false);
    startTransition(async () => {
      const result = await removeProjectSite(projectId, url).catch(() => ({ ok: false }));
      if (!result.ok) setFailed(true);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={onClick}>
        <X aria-hidden="true" />
        {pending ? "Removing" : "Remove"}
        <span className="sr-only"> {url} from this project</span>
      </Button>
      {failed && (
        <p role="alert" className="text-xs text-poor">
          Couldn&apos;t remove it. Try again.
        </p>
      )}
    </div>
  );
}
