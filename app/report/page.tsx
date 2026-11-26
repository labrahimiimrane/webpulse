import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { parseWebsiteUrl } from "@/lib/website-url";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

// Placeholder until features 4-9 add the real analysis and report.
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

  return (
    <Card className="gap-0 p-6">
      <p className="font-mono text-xs text-muted-foreground">Report for</p>
      <h1 className="mt-1 mb-3 font-mono text-xl font-semibold tracking-tight break-all">{parsed.url}</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        The analysis for this website is coming in a later update.
      </p>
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
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-280 flex-1 px-4 py-12 sm:px-6">
        <Suspense fallback={<Card className="h-32 animate-pulse bg-skeleton" aria-label="Loading report" />}>
          <ReportPlaceholder searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
