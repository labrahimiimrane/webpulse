"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Re-runs the server-rendered analysis once; disabled while the refresh is pending. */
export function RetryButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      size="lg"
      disabled={isPending}
      onClick={() => {
        if (isPending) return;
        startTransition(() => router.refresh());
      }}
    >
      {isPending ? (
        <>
          <LoaderCircle className="animate-spin" aria-hidden="true" />
          Retrying…
        </>
      ) : (
        <>
          <RotateCw aria-hidden="true" />
          Try again
        </>
      )}
    </Button>
  );
}
