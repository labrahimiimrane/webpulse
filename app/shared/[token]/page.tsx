import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowRight, Share2 } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { ReportView } from "@/components/report/ReportView";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { psiResponseSchema } from "@/lib/pagespeed/schema";
import { formatAnalysisDate } from "@/lib/report/format";
import { parseWebsiteUrl } from "@/lib/website-url";
import { getActiveShare } from "@/lib/workspace/shares";

// Public, read-only. noindex keeps shared reports out of search; no-referrer keeps the token
// in this URL from leaking to the documentation sites the report links to.
export const metadata: Metadata = {
  title: "Shared report",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Loads an unexpired link and validates its stored snapshot. Never reads or shows the owner. */
async function SharedReport({ params }: { params: Promise<{ token: string }> }) {
  // The expiry check reads the clock, which is request-time work.
  await connection();
  const { token } = await params;

  let share: Awaited<ReturnType<typeof getActiveShare>>;
  try {
    share = await getActiveShare(token, new Date());
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
    console.error(`Shared report failed to load (code: ${code}).`);
    return (
      <p role="alert" className="text-sm text-poor">
        This shared report couldn&apos;t be loaded. Try again in a moment.
      </p>
    );
  }
  if (!share) notFound();

  const snapshot = psiResponseSchema.safeParse(share.snapshot);
  const url = parseWebsiteUrl(share.url);
  if (!snapshot.success || !url.ok || snapshot.data.lighthouseResult.fetchTime !== share.analyzedAt) notFound();

  return (
    <>
      <Card className="mb-5 flex-row flex-wrap items-start justify-between gap-3 bg-muted p-4 text-sm ring-0 print:hidden">
        <div className="flex items-start gap-3">
          <Share2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p>
            <span className="font-semibold">Shared report</span> from an analysis on{" "}
            {formatAnalysisDate(share.analyzedAt) ?? "an earlier date"}. Results are from that run. This link expires on{" "}
            {formatAnalysisDate(share.expiresAt) ?? "a later date"}.
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/">
            Analyze your own website
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </Card>
      <ReportView data={snapshot.data} url={url.url} strategy={share.strategy} variant="saved" />
    </>
  );
}

export default function SharedReportPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Container className="py-8 sm:py-12">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading shared report</p>}>
        <SharedReport params={params} />
      </Suspense>
    </Container>
  );
}
