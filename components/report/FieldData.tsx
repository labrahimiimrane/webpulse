import type { CSSProperties } from "react";
import { CircleAlert, Info, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  FIELD_METRIC_INFO,
  FIELD_METRIC_ORDER,
  type Distribution,
  type FieldAssessment,
  type FieldData as FieldDataModel,
} from "@/lib/report/field";
import type { Rating } from "@/lib/report/scores";
import { RatingIndicator } from "./RatingIndicator";

const VALUE_COLOR: Record<Rating, string> = {
  good: "text-good",
  "needs-improvement": "text-ni",
  poor: "text-poor",
  unavailable: "text-foreground",
};

const ASSESSMENT: Record<FieldAssessment, { label: string; className: string }> = {
  passed: { label: "Passed", className: "bg-good-soft text-good" },
  failed: { label: "Failed", className: "bg-poor-soft text-poor" },
  "not-assessed": { label: "Not enough data", className: "border-dashed border-border bg-na-soft text-muted-foreground" },
};

const pct = (p: number) => `${Math.round(p * 100)}%`;

/** Segment widths come from real data, so each uses one CSS variable (the allowed exception to "no inline styles"). */
const widthVar = (p: number) => ({ "--w": pct(p) }) as CSSProperties;

function DistributionBar({ distribution }: { distribution: Distribution }) {
  const { good, needsImprovement, poor } = distribution;
  return (
    <div className="mt-2">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
        <span className="w-(--w) bg-good" style={widthVar(good)} />
        <span className="w-(--w) bg-ni" style={widthVar(needsImprovement)} />
        <span className="w-(--w) bg-poor" style={widthVar(poor)} />
      </div>
      <p className="mt-1 flex justify-between font-mono text-xs text-muted-foreground">
        <span>
          <span className="sr-only">Good: </span>
          {pct(good)}
        </span>
        <span>
          <span className="sr-only">Needs improvement: </span>
          {pct(needsImprovement)}
        </span>
        <span>
          <span className="sr-only">Poor: </span>
          {pct(poor)}
        </span>
      </p>
    </div>
  );
}

export function FieldData({ data }: { data: FieldDataModel | null }) {
  return (
    <section aria-labelledby="field-data-heading" className="mt-8">
      <div className="mb-4">
        <h2 id="field-data-heading" className="flex flex-wrap items-center gap-3 text-lg font-semibold tracking-tight">
          Core Web Vitals
          <Badge variant="outline" className="gap-1 border-transparent bg-field-soft text-field">
            <Users aria-hidden="true" />
            Field data
          </Badge>
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          What real Chrome users experienced over the previous 28 days, at the 75th percentile. Field and lab
          values are measured differently, so they won&apos;t match exactly.
        </p>
      </div>

      {data === null ? (
        <Card className="flex-row items-center gap-3 border border-dashed border-border bg-na-soft p-4 text-sm text-muted-foreground ring-0">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          No real-user data is available for this page or site yet. The lab metrics above still apply.
        </Card>
      ) : (
        <Card className="gap-5 p-5">
          {data.scope === "origin" && (
            <p className="flex items-start gap-2 rounded-lg bg-field-soft px-3 py-2 text-sm text-field">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Showing data for the whole site, because this page doesn&apos;t have enough real-user traffic.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 border-b pb-4">
            <p className="text-base font-semibold">Core Web Vitals assessment</p>
            <Badge className={cn("h-auto px-2.5 py-1", ASSESSMENT[data.assessment].className)}>
              {ASSESSMENT[data.assessment].label}
            </Badge>
          </div>

          <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {FIELD_METRIC_ORDER.map((key) => {
              const info = FIELD_METRIC_INFO[key];
              const metric = data.metrics[key];
              return (
                <li key={key}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-medium">
                      {info.name}
                      {info.core && (
                        <span className="ml-1.5 font-mono text-[10px] font-medium tracking-wider text-primary uppercase">
                          Core
                        </span>
                      )}
                    </p>
                    <p
                      className={cn(
                        "font-mono text-lg font-semibold whitespace-nowrap",
                        metric ? VALUE_COLOR[metric.rating] : "text-sm font-normal text-muted-foreground",
                      )}
                    >
                      {metric ? metric.displayValue : "Not available"}
                    </p>
                  </div>
                  {metric && (
                    <>
                      <RatingIndicator rating={metric.rating} className="text-xs" />
                      {metric.distribution && <DistributionBar distribution={metric.distribution} />}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </section>
  );
}
