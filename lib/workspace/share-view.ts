// Client-safe pieces of feature 25 (shareable reports): limits, the token format, the stored-report
// checks and messages. Tokens are generated only on the server (lib/workspace/shares.ts).

import { psiResponseSchema, type PsiResponse } from "@/lib/pagespeed/schema";
import { parseWebsiteUrl } from "@/lib/website-url";

/** Active (unexpired) share links one account can hold. */
export const SHARE_LIMIT = 20;
/** Days a share link works before it expires. */
export const SHARE_DAYS = 30;

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** A share token is 32 random bytes as base64url: exactly 43 URL-safe characters. */
export function isShareToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN.test(value);
}

export function sharePath(token: string): string {
  return `/shared/${token}`;
}

/**
 * Validates a stored share before the public page renders it: the snapshot must be a PSI response,
 * the URL a public website address, and the snapshot's fetch time must match the stored analysis
 * time. Returns the parsed snapshot and normalized URL, or null when any check fails (404).
 */
export function parseSharedReport(share: {
  url: string;
  analyzedAt: string;
  snapshot: unknown;
}): { snapshot: PsiResponse; url: string } | null {
  const snapshot = psiResponseSchema.safeParse(share.snapshot);
  const url = parseWebsiteUrl(share.url);
  if (!snapshot.success || !url.ok || snapshot.data.lighthouseResult.fetchTime !== share.analyzedAt) return null;
  return { snapshot: snapshot.data, url: url.url };
}

export const SHARE_MESSAGES = {
  signedOut: "Sign in again to share reports.",
  missing: "This saved analysis isn't in your account.",
  limit: `You can have up to ${SHARE_LIMIT} active share links. Revoke one on your Account page to create another.`,
  unexpected: "Something went wrong. Try again.",
  unavailable: "This shared report isn't available. The link may have expired or been revoked.",
} as const;
