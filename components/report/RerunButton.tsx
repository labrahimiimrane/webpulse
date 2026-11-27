"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircle, RotateCw } from "lucide-react";
import { rerunAnalysis } from "@/app/report/actions";
import { Button } from "@/components/ui/button";
import type { Strategy } from "@/lib/website-url";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <>
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? (
          <>
            <LoaderCircle className="animate-spin" aria-hidden="true" />
            Re-running…
          </>
        ) : (
          <>
            <RotateCw aria-hidden="true" />
            Re-run analysis
          </>
        )}
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {pending ? "Running a fresh analysis…" : ""}
      </span>
    </>
  );
}

/** Skips the cache for this URL + device and re-renders the report with a fresh analysis. */
export function RerunButton({ url, strategy }: { url: string; strategy: Strategy }) {
  return (
    <form action={rerunAnalysis} className="inline-flex items-center">
      <input type="hidden" name="url" value={url} />
      <input type="hidden" name="strategy" value={strategy} />
      <SubmitButton />
    </form>
  );
}
