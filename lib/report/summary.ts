// Plain-language report summary built only from the four category ratings.
// No averages, no new numbers, no re-derived thresholds. Pure and client-safe.
import { CATEGORY_LABEL, CATEGORY_ORDER, scoreRating, type CategoryKey, type CategoryScores, type Rating } from "./scores";

export type ReportSummary = {
  /** 1-4 sentences, rendered in order. */
  sentences: string[];
  /** Rating of the lowest available score; "unavailable" when none. */
  tone: Rating;
};

/** "A", "A and B", "A, B and C". */
export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

const labels = (keys: CategoryKey[]) => joinList(keys.map((k) => CATEGORY_LABEL[k]));

export function summarizeScores(scores: CategoryScores): ReportSummary {
  const available = CATEGORY_ORDER.filter((k) => scores[k] !== null);
  const unavailable = CATEGORY_ORDER.filter((k) => scores[k] === null);

  if (available.length === 0) {
    return { sentences: ["We couldn't get category scores for this analysis."], tone: "unavailable" };
  }

  const sentences: string[] = [];
  const good = available.filter((k) => scoreRating(scores[k]) === "good");
  // Stable sort keeps CATEGORY_ORDER for ties.
  const attention = available
    .filter((k) => scoreRating(scores[k]) !== "good")
    .sort((a, b) => (scores[a] as number) - (scores[b] as number));

  if (attention.length === 0) {
    sentences.push("All measured categories are in good shape.");
  } else {
    if (good.length > 0) sentences.push(`${labels(good)} ${good.length === 1 ? "is" : "are"} in good shape.`);
    sentences.push(`${CATEGORY_LABEL[attention[0]]} needs the most attention.`);
    if (attention.length > 1) sentences.push(`${labels(attention.slice(1))} could also be improved.`);
  }

  if (unavailable.length > 0) sentences.push(`${labels(unavailable)} couldn't be measured in this run.`);

  const lowest = Math.min(...available.map((k) => scores[k] as number));
  return { sentences, tone: scoreRating(lowest) };
}
