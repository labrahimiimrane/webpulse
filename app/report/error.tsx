"use client";

import { useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, CircleAlert, LoaderCircle, RotateCw } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

// Catches unexpected errors while rendering /report. Never shows the error
// message or stack; known PSI failures are handled by the page's error cards.
export default function ReportError({ retry }: { error: unknown; retry: () => void }) {
  const [isPending, startTransition] = useTransition();

  return (
    <Container className="py-12">
      <Card role="alert" className="gap-0 p-6">
        <div className="flex items-start gap-3">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-poor" aria-hidden="true" />
          <div>
            <h1 className="mb-1 text-lg font-semibold">Something went wrong</h1>
            <p className="mb-4 text-sm text-muted-foreground">
              We hit an unexpected problem while preparing this report.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="lg"
                disabled={isPending}
                onClick={() => startTransition(() => retry())}
              >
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
          </div>
        </div>
      </Card>
    </Container>
  );
}
