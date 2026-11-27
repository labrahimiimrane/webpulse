import { Suspense, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { AnalysisLoading } from "@/components/report/AnalysisLoading";
import { AuditResults } from "@/components/report/AuditResults";
import { DeviceSwitch } from "@/components/report/DeviceSwitch";
import { FieldData } from "@/components/report/FieldData";
import { LabMetrics } from "@/components/report/LabMetrics";
import { Recommendations } from "@/components/report/Recommendations";
import { DeviceLabel } from "@/components/report/DeviceLabel";
import { RecordAnalysis } from "@/components/report/RecordAnalysis";
import { BackHome, ReportHeader } from "@/components/report/ReportHeader";
import { RetryButton } from "@/components/report/RetryButton";
import { ScoreCards, SummaryBanner } from "@/components/report/ScoreCards";
import { Card } from "@/components/ui/card";
import { getPageSpeedReport } from "@/lib/pagespeed/cached";
import { getErrorCopy } from "@/lib/pagespeed/error-copy";
import { extractAudits } from "@/lib/report/audits";
import { extractFieldData } from "@/lib/report/field";
import { extractLabMetrics } from "@/lib/report/metrics";
import { buildRecommendations } from "@/lib/report/recommendations";
import { extractCategoryScores } from "@/lib/report/scores";
import { summarizeScores } from "@/lib/report/summary";
import { parseStrategy, parseWebsiteUrl } from "@/lib/website-url";

// PSI can take up to the client's 60 s timeout; leave headroom for rendering.
export const maxDuration = 90;

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function ReportResult({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const raw = params.url;
  const parsed = parseWebsiteUrl(Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? ""));
  const strategy = parseStrategy(params.strategy);

  if (!parsed.ok) {
    const copy = getErrorCopy("invalid_url");
    return (
      <ErrorCard title={copy.title}>
        <p className="mb-4 text-sm text-muted-foreground">{copy.body}</p>
        <BackHome />
      </ErrorCard>
    );
  }

  const result = await getPageSpeedReport(parsed.url, strategy);

  if (!result.ok) {
    const copy = getErrorCopy(result.error.kind);
    return (
      <ErrorCard title={copy.title}>
        <p className="mb-3 text-sm text-muted-foreground">{copy.body}</p>
        <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-faint">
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

  const lighthouse = result.data.lighthouseResult;
  const finalUrl = lighthouse.finalDisplayedUrl ?? lighthouse.finalUrl ?? lighthouse.requestedUrl;
  const scores = extractCategoryScores(result.data);
  const audits = extractAudits(result.data);
  const hasAudits = audits.opportunities.length + audits.failed.length + audits.passed.length > 0;

  return (
    <>
      <RecordAnalysis url={parsed.url} strategy={strategy} analyzedAt={lighthouse.fetchTime} />
      <ReportHeader
        finalUrl={finalUrl}
        requestedUrl={parsed.url}
        fetchTime={lighthouse.fetchTime}
        lighthouseVersion={lighthouse.lighthouseVersion}
        strategy={strategy}
      />
      <SummaryBanner summary={summarizeScores(scores)} />
      <ScoreCards scores={scores} />
      <LabMetrics metrics={extractLabMetrics(result.data)} strategy={strategy} />
      <FieldData data={extractFieldData(result.data)} />
      <AuditResults results={audits} />
      <Recommendations recommendations={buildRecommendations(audits)} hasAudits={hasAudits} />
    </>
  );
}

function ErrorCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card role="alert" className="gap-0 p-6">
      <div className="flex items-start gap-3">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-poor" aria-hidden="true" />
        <div className="min-w-0">
          <h1 className="mb-1 text-lg font-semibold">{title}</h1>
          {children}
        </div>
      </div>
    </Card>
  );
}

export default function ReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Container className="py-12">
      <Suspense fallback={<AnalysisLoading />}>
        <ReportResult searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}
