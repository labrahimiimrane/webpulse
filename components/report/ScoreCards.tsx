import type { CSSProperties } from "react";
import { Activity } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CATEGORY_LABEL, CATEGORY_ORDER, scoreRating, type CategoryScores, type Rating } from "@/lib/report/scores";
import type { ReportSummary } from "@/lib/report/summary";
import { RATING_LABEL } from "./RatingIndicator";

// Static class maps so Tailwind can see every color.
const DIAL_COLOR: Record<Rating, string> = {
  good: "[--c:var(--color-good)]",
  "needs-improvement": "[--c:var(--color-ni)]",
  poor: "[--c:var(--color-poor)]",
  unavailable: "[--c:var(--color-na)]",
};

const BADGE: Record<Rating, string> = {
  good: "bg-good-soft text-good",
  "needs-improvement": "bg-ni-soft text-ni",
  poor: "bg-poor-soft text-poor",
  unavailable: "border-dashed border-border bg-na-soft text-muted-foreground",
};

/** Dial fill comes from real data, so it uses one CSS variable (the allowed inline-style exception). */
const fillVar = (score: number) => ({ "--p": `${score}%` }) as CSSProperties;

export function SummaryBanner({ summary }: { summary: ReportSummary }) {
  return (
    <Card className="mb-5 flex-row items-start gap-3 bg-accent p-4 text-accent-foreground ring-0 sm:px-5">
      <Activity className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p className="text-sm">
        <span className="font-semibold">Summary: </span>
        {summary.sentences.join(" ")}
      </p>
    </Card>
  );
}

export function ScoreCards({ scores }: { scores: CategoryScores }) {
  return (
    <section aria-label="Category scores">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CATEGORY_ORDER.map((key) => {
          const score = scores[key];
          const rating = scoreRating(score);
          const label = CATEGORY_LABEL[key];
          return (
            <li key={key}>
              <Card className="h-full items-center gap-3 p-6 text-center">
                {score === null ? (
                  <div
                    className="grid size-28 place-items-center rounded-full border-2 border-dashed border-na bg-na-soft font-mono text-3xl text-na"
                    aria-hidden="true"
                  >
                    —
                  </div>
                ) : (
                  <div
                    className={cn(
                      "grid size-28 place-items-center rounded-full bg-[conic-gradient(var(--c)_var(--p),var(--color-track)_0)]",
                      DIAL_COLOR[rating],
                    )}
                    style={fillVar(score)}
                    aria-hidden="true"
                  >
                    <span className="grid size-24 place-items-center rounded-full bg-card font-mono text-3xl font-semibold tracking-tight text-(--c)">
                      {score}
                    </span>
                  </div>
                )}
                <h2 className="text-base font-semibold">
                  {label}
                  <span className="sr-only">: {score === null ? "Unavailable" : `${score}, ${RATING_LABEL[rating]}`}</span>
                </h2>
                <Badge className={cn("h-auto px-2.5 py-1", BADGE[rating])} aria-hidden="true">
                  {RATING_LABEL[rating]}
                </Badge>
                {score === null && (
                  <p className="max-w-52 text-xs text-muted-foreground">
                    Google didn&apos;t return a score for this category.
                  </p>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
