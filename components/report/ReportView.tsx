import type { PsiResponse } from "@/lib/pagespeed/schema";
import { extractAudits } from "@/lib/report/audits";
import { extractFieldData } from "@/lib/report/field";
import { extractLabMetrics } from "@/lib/report/metrics";
import { buildRecommendations } from "@/lib/report/recommendations";
import { extractCategoryScores } from "@/lib/report/scores";
import { summarizeScores } from "@/lib/report/summary";
import type { Strategy } from "@/lib/website-url";
import { AuditResults } from "./AuditResults";
import { FieldData } from "./FieldData";
import { LabMetrics } from "./LabMetrics";
import { Recommendations } from "./Recommendations";
import { ReportHeader } from "./ReportHeader";
import { ScoreCards, SummaryBanner } from "./ScoreCards";

/** The full report body for one successful analysis. `url` is the normalized requested URL. */
export function ReportView({ data, url, strategy }: { data: PsiResponse; url: string; strategy: Strategy }) {
  const lighthouse = data.lighthouseResult;
  const finalUrl = lighthouse.finalDisplayedUrl ?? lighthouse.finalUrl ?? lighthouse.requestedUrl;
  const scores = extractCategoryScores(data);
  const audits = extractAudits(data);
  const hasAudits = audits.opportunities.length + audits.failed.length + audits.passed.length > 0;

  return (
    <>
      <ReportHeader
        finalUrl={finalUrl}
        requestedUrl={url}
        fetchTime={lighthouse.fetchTime}
        lighthouseVersion={lighthouse.lighthouseVersion}
        strategy={strategy}
      />
      <SummaryBanner summary={summarizeScores(scores)} />
      <ScoreCards scores={scores} />
      <LabMetrics metrics={extractLabMetrics(data)} strategy={strategy} />
      <FieldData data={extractFieldData(data)} />
      <AuditResults results={audits} />
      <Recommendations recommendations={buildRecommendations(audits)} hasAudits={hasAudits} />
    </>
  );
}
