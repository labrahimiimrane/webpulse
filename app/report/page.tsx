import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { runPageSpeed } from "@/lib/pagespeed/client";
import { parseWebsiteUrl } from "@/lib/website-url";

// PSI can take up to the client's 60 s timeout; leave headroom for rendering.
export const maxDuration = 90;

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

// Minimal analysis result until features 5-9 add loading, error and report UX.
async function ReportPlaceholder({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).url;
  const parsed = parseWebsiteUrl(Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? ""));

  if (!parsed.ok) {
    return (
      <Card role="alert" className="gap-0 p-6">
        <div className="flex items-start gap-3">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-poor" aria-hidden="true" />
          <div>
            <h1 className="mb-1 text-lg font-semibold">
              This report link doesn&apos;t contain a valid website address
            </h1>
            <p className="mb-4 text-sm text-muted-foreground">
              Go back to the homepage and enter the website you want to analyze.
            </p>
            <BackHome />
          </div>
        </div>
      </Card>
    );
  }

  const result = await runPageSpeed(parsed.url, "mobile");

  if (!result.ok) {
    return (
      <Card role="alert" className="gap-0 p-6">
        <div className="flex items-start gap-3">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-poor" aria-hidden="true" />
          <div>
            <h1 className="mb-1 text-lg font-semibold">We couldn&apos;t analyze this website right now</h1>
            <p className="mb-1 font-mono text-sm break-all text-muted-foreground">{parsed.url}</p>
            <p className="mb-4 font-mono text-xs text-faint">error: {result.error.kind}</p>
            <BackHome />
          </div>
        </div>
      </Card>
    );
  }

  const lighthouse = result.data.lighthouseResult;
  const finalUrl = lighthouse.finalDisplayedUrl ?? lighthouse.finalUrl ?? lighthouse.requestedUrl;

  return (
    <Card className="gap-0 p-6">
      <p className="font-mono text-xs text-muted-foreground">Analysis received</p>
      <h1 className="mt-1 mb-3 font-mono text-xl font-semibold tracking-tight break-all">{finalUrl}</h1>
      <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Lighthouse</dt>
        <dd className="font-mono">{lighthouse.lighthouseVersion}</dd>
        <dt className="text-muted-foreground">Fetched</dt>
        <dd className="font-mono">{lighthouse.fetchTime}</dd>
      </dl>
      <p className="mb-4 text-sm text-muted-foreground">The full report is coming in a later update.</p>
      <BackHome />
    </Card>
  );
}

function BackHome() {
  return (
    <Button asChild variant="outline" size="lg">
      <Link href="/">
        <ArrowLeft aria-hidden="true" />
        Analyze another website
      </Link>
    </Button>
  );
}

export default function ReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Container className="py-12">
      <Suspense
        fallback={
          <Card role="status" className="gap-3 p-6">
            <div className="h-4 w-40 animate-pulse rounded-md bg-skeleton" aria-hidden="true" />
            <div className="h-6 w-72 max-w-full animate-pulse rounded-md bg-skeleton" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">Analyzing… this can take up to a minute.</p>
          </Card>
        }
      >
        <ReportPlaceholder searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}
