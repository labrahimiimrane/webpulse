import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ArrowLeft, CircleAlert, Monitor, Smartphone } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { AnalysisLoading } from "@/components/report/AnalysisLoading";
import { FieldData } from "@/components/report/FieldData";
import { LabMetrics } from "@/components/report/LabMetrics";
import { RatingIndicator } from "@/components/report/RatingIndicator";
import { RetryButton } from "@/components/report/RetryButton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { runPageSpeed } from "@/lib/pagespeed/client";
import { getErrorCopy } from "@/lib/pagespeed/error-copy";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  extractCategoryScores,
  scoreRating,
  type CategoryScores,
} from "@/lib/report/scores";
import { extractLabMetrics } from "@/lib/report/metrics";
import { extractFieldData } from "@/lib/report/field";
import { parseStrategy, parseWebsiteUrl, type Strategy } from "@/lib/website-url";

// PSI can take up to the client's 60 s timeout; leave headroom for rendering.
export const maxDuration = 90;

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const DEVICE_LABEL: Record<Strategy, string> = { mobile: "Mobile", desktop: "Desktop" };


// Minimal analysis result until features 6-9 add scores, metrics and the full report.
async function ReportResult({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const raw = params.url;
  const parsed = parseWebsiteUrl(Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? ""));
  const strategy = parseStrategy(params.strategy);

  if (!parsed.ok) {
    return (
      <ErrorCard title="This report link doesn't contain a valid website address">
        <p className="mb-4 text-sm text-muted-foreground">
          Go back to the homepage and enter the website you want to analyze.
        </p>
        <BackHome />
      </ErrorCard>
    );
  }

  const result = await runPageSpeed(parsed.url, strategy);

  if (!result.ok) {
    const copy = getErrorCopy(result.error.kind);
    return (
      <ErrorCard title={copy.title}>
        <p className="mb-3 text-sm text-muted-foreground">{copy.body}</p>
        <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-faint">
          <span className="break-all">{parsed.url}</span>
          <DeviceLabel strategy={strategy} />
        </p>
        <div className="flex flex-wrap gap-2">
          {copy.retryable && <RetryButton />}
          <BackHome />
        </div>
      </ErrorCard>
    );
  }

  const lighthouse = result.data.lighthouseResult;
  const finalUrl = lighthouse.finalDisplayedUrl ?? lighthouse.finalUrl ?? lighthouse.requestedUrl;
  const scores = extractCategoryScores(result.data);
  const labMetrics = extractLabMetrics(result.data);
  const fieldData = extractFieldData(result.data);

  return (
    <>
    <Card className="gap-0 p-6">
      <p className="font-mono text-xs text-muted-foreground">Analysis received</p>
      <h1 className="mt-1 mb-3 font-mono text-xl font-semibold tracking-tight break-all">{finalUrl}</h1>
      <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Device</dt>
        <dd>
          <DeviceLabel strategy={strategy} />
        </dd>
        <dt className="text-muted-foreground">Lighthouse</dt>
        <dd className="font-mono">{lighthouse.lighthouseVersion}</dd>
        <dt className="text-muted-foreground">Fetched</dt>
        <dd className="font-mono">{lighthouse.fetchTime}</dd>
      </dl>
      <ScoreList scores={scores} />
      <p className="mb-4 text-sm text-muted-foreground">The full report is coming in a later update.</p>
      <BackHome />
    </Card>
    <LabMetrics metrics={labMetrics} strategy={strategy} />
    <FieldData data={fieldData} />
    </>
  );
}

// Minimal score display; feature 9 replaces it with score cards.
function ScoreList({ scores }: { scores: CategoryScores }) {
  return (
    <dl aria-label="Category scores" className="mb-4 grid grid-cols-[auto_auto_1fr] items-center gap-x-4 gap-y-1.5 border-t pt-4 text-sm">
      {CATEGORY_ORDER.map((key) => {
        const score = scores[key];
        const rating = scoreRating(score);
        return (
          <div key={key} className="contents">
            <dt className="text-muted-foreground">{CATEGORY_LABEL[key]}</dt>
            <dd className={cn("font-mono font-semibold", score === null && "font-normal text-muted-foreground")}>
              {score === null ? "Unavailable" : score}
            </dd>
            <dd>
              <RatingIndicator rating={rating} hideLabel={score === null} />
            </dd>
          </div>
        );
      })}
    </dl>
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

function DeviceLabel({ strategy }: { strategy: Strategy }) {
  const Icon = strategy === "desktop" ? Monitor : Smartphone;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="size-3.5" aria-hidden="true" />
      {DEVICE_LABEL[strategy]}
    </span>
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
      <Suspense fallback={<AnalysisLoading />}>
        <ReportResult searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}
