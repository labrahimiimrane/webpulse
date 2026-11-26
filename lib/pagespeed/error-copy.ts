// User-facing copy for each PageSpeed error kind. Plain module (no server-only)
// so client components can share it. Never surfaces raw upstream text.
import type { PageSpeedErrorKind } from "./client";

export type ErrorCopy = { title: string; body: string; retryable: boolean };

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
  },
  rate_limited: {
    title: "Too many analyses right now",
    body: "We've reached the analysis service's request limit. Your URL is fine; wait a moment and try again.",
    retryable: true,
  },
  unreachable: {
    title: "We couldn't load this page",
    body: "Google couldn't load the page to analyze it. Check that it's public and loads in your browser.",
    retryable: true,
  },
  upstream: {
    title: "The analysis service had a problem",
    body: "Something went wrong on Google's side. Try again in a moment.",
    retryable: true,
  },
  invalid_response: {
    title: "We got an unexpected result",
    body: "The analysis came back in a format we couldn't read. Try again in a moment.",
    retryable: true,
  },
} as const satisfies Record<PageSpeedErrorKind, ErrorCopy>;

export function getErrorCopy(kind: PageSpeedErrorKind): ErrorCopy {
  return ERROR_COPY[kind];
}
