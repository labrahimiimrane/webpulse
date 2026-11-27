// Carries a classified PageSpeed failure across the 'use cache' boundary.
// React Flight rebuilds thrown values as plain Errors and keeps only `digest`,
// so the failure is encoded there and strictly validated on the way out. Pure.
import type { PageSpeedError, PageSpeedErrorKind } from "./client";
import { ERROR_COPY } from "./error-copy";

const PREFIX = "PAGESPEED_FAILURE";

export function encodeFailureDigest(error: PageSpeedError): string {
  return error.status === undefined ? `${PREFIX}:${error.kind}` : `${PREFIX}:${error.kind}:${error.status}`;
}

/** The failure encoded by encodeFailureDigest, or null for anything else (including hostile input). */
export function decodeFailureDigest(value: unknown): PageSpeedError | null {
  if (typeof value !== "string") return null;
  const parts = value.split(":");
  if (parts.length < 2 || parts.length > 3 || parts[0] !== PREFIX) return null;

  const kind = parts[1];
  if (!Object.hasOwn(ERROR_COPY, kind)) return null;
  if (parts.length === 2) return { kind: kind as PageSpeedErrorKind };

  if (!/^\d{3}$/.test(parts[2])) return null;
  const status = Number(parts[2]);
  if (status < 100 || status > 599) return null;
  return { kind: kind as PageSpeedErrorKind, status };
}
