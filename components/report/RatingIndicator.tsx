import { cn } from "@/lib/utils";
import type { Rating } from "@/lib/report/scores";

export const RATING_LABEL: Record<Rating, string> = {
  good: "Good",
  "needs-improvement": "Needs improvement",
  poor: "Poor",
  unavailable: "Unavailable",
};

const RATING_MARKER: Record<Rating, string> = {
  good: "bg-good",
  "needs-improvement": "bg-ni",
  poor: "bg-poor",
  unavailable: "border border-dashed border-na",
};

/** Colored marker plus the rating word, so meaning never depends on color alone. */
export function RatingIndicator({
  rating,
  hideLabel = false,
  className,
}: {
  rating: Rating;
  /** Hide the word when an adjacent value already reads "Unavailable". */
  hideLabel?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-muted-foreground", className)}>
      <span className={cn("size-2 shrink-0 rounded-full", RATING_MARKER[rating])} aria-hidden="true" />
      {hideLabel ? null : RATING_LABEL[rating]}
    </span>
  );
}
