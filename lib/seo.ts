// Site-wide SEO helpers. Pure and client-safe.
import { parseWebsiteUrl } from "@/lib/website-url";

const LOCAL_SITE_URL = "http://localhost:3000";

/**
 * Absolute base URL for metadata, robots and the sitemap. Vercel sets
 * VERCEL_PROJECT_PRODUCTION_URL (a bare host) automatically, and it follows a
 * custom domain once one is added. Locally there is no such variable.
 */
export function siteUrl(env: { VERCEL_PROJECT_PRODUCTION_URL?: string }): string {
  const raw = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (!raw) return LOCAL_SITE_URL;
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProtocol.replace(/\/+$/, "");
}

/** Report page title from the query alone: never fetches the report. */
export function reportTitle(rawUrl: string | string[] | undefined): string {
  const value = Array.isArray(rawUrl) ? (rawUrl[0] ?? "") : (rawUrl ?? "");
  const parsed = parseWebsiteUrl(value);
  if (!parsed.ok) return "Audit report";
  return `${new URL(parsed.url).host} audit report`;
}
