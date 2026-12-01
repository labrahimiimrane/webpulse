// User-facing copy for each PageSpeed error kind. Plain module (no server-only)
// so client components can share it. Never surfaces raw upstream text.
import type { PageSpeedErrorKind } from "./client";

/** `hints` are short, app-authored "what to try" sentences, rendered as plain text. */
export type ErrorCopy = { title: string; body: string; retryable: boolean; hints?: readonly string[] };

export const ERROR_COPY = {
  invalid_url: {
    title: "This report link doesn't contain a valid website address",
    body: "Go back to the homepage and enter the website you want to analyze.",
    retryable: false,
  },
  not_configured: {
    title: "Analysis is temporarily unavailable",
    body: "WebPulse can't reach its analysis service right now. Please try again later.",
    retryable: false,
  },
  timeout: {
    title: "The analysis took too long",
    body: "Google PageSpeed Insights didn't finish in time. Slow or very heavy pages can cause this.",
    retryable: true,
    hints: [
      "Check that the site loads in your browser.",
      "Try the other device; desktop analyses often finish faster.",
    ],
  },
  rate_limited: {
    title: "Too many analyses right now",
    body: "We've reached the analysis service's request limit. Your URL is fine; wait a moment and try again.",
    retryable: true,
    hints: ["Wait a minute before retrying."],
  },
  unreachable: {
    title: "We couldn't load this page",
    body: "Google couldn't load the page to analyze it. Check that it's public and loads in your browser.",
    retryable: true,
    hints: [
      "Check that the address is spelled correctly.",
      "Make sure the page is public, with no login, VPN or firewall in front of it.",
    ],
  },
  upstream: {
    title: "The analysis service had a problem",
    body: "Something went wrong on Google's side. Try again in a moment.",
    retryable: true,
    hints: ["These problems are usually temporary, so try again in a moment."],
  },
  invalid_response: {
    title: "We got an unexpected result",
    body: "The analysis came back in a format we couldn't read. Try again in a moment.",
    retryable: true,
    hints: ["Try again in a moment; a fresh analysis usually comes back normally."],
  },
} as const satisfies Record<PageSpeedErrorKind, ErrorCopy>;

export function getErrorCopy(kind: PageSpeedErrorKind): ErrorCopy {
  return ERROR_COPY[kind];
}

/** Generic reason for a stored failure whose kind this version doesn't know. */
export const UNKNOWN_FAILURE_REASON = "The check didn't finish";

/**
 * A short reason for a stored monitor failure. `kind` comes from the database, so it is checked
 * against ERROR_COPY (the one list of kinds) instead of being trusted as a PageSpeedErrorKind.
 */
export function monitorFailureReason(kind: string | null | undefined): string {
  return kind && Object.hasOwn(ERROR_COPY, kind) ? ERROR_COPY[kind as PageSpeedErrorKind].title : UNKNOWN_FAILURE_REASON;
}
