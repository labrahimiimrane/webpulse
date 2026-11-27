import { FlaskConical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { METRIC_INFO, METRIC_ORDER, type LabMetrics as LabMetricsData } from "@/lib/report/metrics";
import type { Rating } from "@/lib/report/scores";
import type { Strategy } from "@/lib/website-url";
import { RatingIndicator } from "./RatingIndicator";

const VALUE_COLOR: Record<Rating, string> = {
  good: "text-good",
  "needs-improvement": "text-ni",
  poor: "text-poor",
  unavailable: "text-foreground",
};

const DEVICE: Record<Strategy, string> = { mobile: "mobile", desktop: "desktop" };

export function LabMetrics({ metrics, strategy }: { metrics: LabMetricsData; strategy: Strategy }) {
  return (
    <section aria-labelledby="lab-metrics-heading" className="mt-8">
      <div className="mb-4">
        <h2 id="lab-metrics-heading" className="flex flex-wrap items-center gap-3 text-lg font-semibold tracking-tight">
          Performance metrics
          <Badge variant="outline" className="gap-1 border-border bg-lab-soft text-lab">
            <FlaskConical aria-hidden="true" />
            Lab data
          </Badge>
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Measured in a simulated Lighthouse run on {DEVICE[strategy]}, not from real visitors. Useful for
          finding problems; real-user experience can differ.
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {METRIC_ORDER.map((key) => {
          const info = METRIC_INFO[key];
          const metric = metrics[key];
          return (
            <li key={key} className="break-inside-avoid last:col-span-2 md:last:col-span-1">
              <Card className="h-full min-w-0 gap-2 p-4">
                <p className="text-xs font-medium text-muted-foreground">
                  <abbr title={info.name} className="no-underline">
                    {info.short}
                  </abbr>
                </p>
                {metric ? (
                  <>
                    <p className={cn("font-mono text-xl font-semibold tracking-tight break-words sm:text-2xl", VALUE_COLOR[metric.rating])}>
                      {metric.displayValue}
                    </p>
                    <RatingIndicator rating={metric.rating} className="text-xs" />
                  </>
                ) : (
                  <>
                    <p className="font-mono text-lg font-semibold tracking-tight text-muted-foreground sm:text-2xl">
                      Unavailable
                    </p>
                    <RatingIndicator rating="unavailable" hideLabel className="text-xs" />
                  </>
                )}
                <p className="mt-auto text-xs text-muted-foreground">{info.name}</p>
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
