import { Suspense } from "react";
import type { Metadata } from "next";
import { Container } from "@/components/layout/Container";
import { AnalysisLoading } from "@/components/report/AnalysisLoading";
import { DeviceSwitch } from "@/components/report/DeviceSwitch";
import { ErrorCard } from "@/components/report/ErrorCard";
import { DeviceLabel } from "@/components/report/DeviceLabel";
import { RecordAnalysis } from "@/components/report/RecordAnalysis";
import { BackHome } from "@/components/report/ReportHeader";
import { ReportView } from "@/components/report/ReportView";
import { RetryButton } from "@/components/report/RetryButton";
import { SaveToHistory } from "@/components/report/SaveToHistory";
import { getPageSpeedReport } from "@/lib/pagespeed/cached";
import { getErrorCopy } from "@/lib/pagespeed/error-copy";
import { toHistorySnapshot } from "@/lib/report/history";
import { saveReportToAccount } from "@/lib/workspace/save-report";
import { reportTitle } from "@/lib/seo";
import { parseStrategy, parseWebsiteUrl } from "@/lib/website-url";

// PSI can take up to the client's 60 s timeout; leave headroom for rendering.
export const maxDuration = 90;

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

// Built from the query only: never calls PageSpeed. Report pages stay out of search
// indexes (robots.ts also disallows /report so crawlers don't spend the API quota).
export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  return { title: reportTitle((await searchParams).url), robots: { index: false, follow: false } };
}

async function ReportResult({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const raw = params.url;
  const parsed = parseWebsiteUrl(Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? ""));
  const strategy = parseStrategy(params.strategy);

  if (!parsed.ok) {
    const copy = getErrorCopy("invalid_url");
    return (
      <ErrorCard kind="invalid_url" title={copy.title} body={copy.body}>
        <BackHome />
      </ErrorCard>
    );
  }

  const result = await getPageSpeedReport(parsed.url, strategy);

  if (!result.ok) {
    const copy = getErrorCopy(result.error.kind);
    return (
      <ErrorCard kind={result.error.kind} title={copy.title} body={copy.body} hints={copy.hints}>
        <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground">
          <span className="break-all">{parsed.url}</span>
          <DeviceLabel strategy={strategy} />
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {copy.retryable && <RetryButton />}
          {copy.retryable && <DeviceSwitch url={parsed.url} strategy={strategy} />}
          <BackHome />
        </div>
      </ErrorCard>
    );
  }

  const snapshot = toHistorySnapshot(result.data);
  await saveReportToAccount({ url: parsed.url, strategy, snapshot });

  return (
    <>
      <RecordAnalysis url={parsed.url} strategy={strategy} analyzedAt={result.data.lighthouseResult.fetchTime} />
      {/* Signed out, this browser keeps the history; signed in, the account does (saved above). */}
      <SaveToHistory url={parsed.url} strategy={strategy} snapshot={snapshot} />
      <ReportView data={result.data} url={parsed.url} strategy={strategy} />
    </>
  );
}

export default function ReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Container className="py-8 sm:py-12">
      <Suspense fallback={<AnalysisLoading />}>
        <ReportResult searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}
