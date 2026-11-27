"use client";

import { useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, LoaderCircle, RotateCw } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";
import { ErrorCard } from "@/components/report/ErrorCard";

// Catches unexpected errors while rendering /report. Never shows the error
// message or stack; known PSI failures are handled by the page's error cards.
export default function ReportError({ retry }: { error: unknown; retry: () => void }) {
  const [isPending, startTransition] = useTransition();

  return (
    <Container className="py-8 sm:py-12">
      <ErrorCard
        kind="unexpected"
        title="Something went wrong"
        body="We hit an unexpected problem while preparing this report."
      >
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="lg" disabled={isPending} onClick={() => startTransition(() => retry())}>
            {isPending ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : (
              <RotateCw aria-hidden="true" />
            )}
            Try again
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/">
              <ArrowLeft aria-hidden="true" />
              Analyze another website
            </Link>
          </Button>
        </div>
      </ErrorCard>
    </Container>
  );
}
