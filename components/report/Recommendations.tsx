import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  groupRecommendationsByCategory,
  topRecommendations,
  TOP_RECOMMENDATIONS,
  type Recommendation,
} from "@/lib/report/recommendations";
import { CATEGORY_LABEL, CATEGORY_ORDER, type CategoryKey, type Rating } from "@/lib/report/scores";
import { InlineMarkdown } from "./InlineMarkdown";
import { RATING_LABEL } from "./RatingIndicator";

const RANK_TILE: Record<Rating, string> = {
  poor: "bg-poor-soft text-poor",
  "needs-improvement": "bg-ni-soft text-ni",
  good: "bg-good-soft text-good",
  unavailable: "bg-muted text-muted-foreground",
};

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">{label}</p>
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

function RecommendationCard({ rec }: { rec: Recommendation }) {
  return (
    <li className="break-inside-avoid">
      <Card className="grid grid-cols-[2.5rem_1fr] gap-x-3 gap-y-0 p-4 sm:gap-x-4 sm:p-5">
        <span
          className={cn("grid size-10 place-items-center rounded-lg font-mono text-sm font-semibold", RANK_TILE[rec.rating])}
          aria-hidden="true"
        >
          {rec.priority}
        </span>
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h4 className="mr-1 text-base font-semibold text-foreground">
              <span className="sr-only">Priority {rec.priority}: </span>
              {rec.title}
            </h4>
            <Badge variant="outline" className="font-normal text-muted-foreground">
              {CATEGORY_LABEL[rec.category]}
            </Badge>
            <span className="text-xs text-muted-foreground">{RATING_LABEL[rec.rating]}</span>
            {rec.savingsDisplay && (
              <span className="font-mono text-xs font-medium text-ni">
                <span className="sr-only">Estimated savings </span>−{rec.savingsDisplay}
              </span>
            )}
          </div>

          {rec.source === "curated" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {rec.whyItMatters && <Block label="Why it matters">{rec.whyItMatters}</Block>}
              {rec.howToFix && <Block label="How to fix">{rec.howToFix}</Block>}
            </div>
          ) : (
            <Block label="About this issue">
              {rec.whyItMatters ? <InlineMarkdown text={rec.whyItMatters} /> : "No description provided."}
            </Block>
          )}

          {rec.docsUrl && (
            <p className="mt-3 text-sm">
              {/* docsUrl is a canonical https href extracted by parseInlineMarkdown. */}
              <a
                href={rec.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                Documentation<span aria-hidden="true"> ↗</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </p>
          )}
        </div>
      </Card>
    </li>
  );
}

/** Every recommendation by category: the "Show all" list on screen and the whole list in print. */
function GroupedRecommendations({ grouped }: { grouped: Record<CategoryKey, Recommendation[]> }) {
  return (
    <div className="grid gap-6">
      {CATEGORY_ORDER.filter((key) => grouped[key].length > 0).map((key) => (
        <div key={key}>
          <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {CATEGORY_LABEL[key]} <span className="font-mono font-normal">({grouped[key].length})</span>
          </h3>
          <ul className="grid gap-3">
            {grouped[key].map((rec) => (
              <RecommendationCard key={rec.auditId} rec={rec} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function Recommendations({ recommendations, hasAudits }: { recommendations: Recommendation[]; hasAudits: boolean }) {
  const top = topRecommendations(recommendations);
  const grouped = groupRecommendationsByCategory(recommendations);

  return (
    <section aria-labelledby="recommendations-heading" className="mt-8">
      <div className="mb-4">
        <h2 id="recommendations-heading" className="text-lg font-semibold tracking-tight">
          Recommendations
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          What to fix first, ranked by impact. Performance and accessibility issues come first.
        </p>
      </div>

      {!hasAudits ? (
        <Card className="border border-dashed border-border bg-na-soft p-4 text-sm text-muted-foreground ring-0">
          Recommendations appear when audit details are available.
        </Card>
      ) : recommendations.length === 0 ? (
        <Card className="bg-good-soft p-4 text-sm text-good ring-0">Nothing to fix. Every measured audit passed.</Card>
      ) : (
        <>
          <div className="print:hidden">
            <h3 className="sr-only">Top recommendations</h3>
            <ol className="grid gap-3">
              {top.map((rec) => (
                <RecommendationCard key={rec.auditId} rec={rec} />
              ))}
            </ol>

            {recommendations.length > TOP_RECOMMENDATIONS && (
              <details className="group mt-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                  Show all {recommendations.length} recommendations
                  <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="mt-4">
                  <GroupedRecommendations grouped={grouped} />
                </div>
              </details>
            )}
          </div>
          {/* The PDF lists every recommendation; a closed <details> would hide all but the top 5. */}
          <div className="hidden print:block">
            <GroupedRecommendations grouped={grouped} />
          </div>
        </>
      )}
    </section>
  );
}
