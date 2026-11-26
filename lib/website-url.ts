import { z } from "zod";

export const URL_MESSAGES = {
  empty: "Enter a website address.",
  unparseable: "Enter a valid website address, like example.com.",
  protocol: "Only http:// and https:// addresses can be analyzed.",
  credentials: "Remove the username and password from the address.",
  notPublic: "Enter a public website address, like example.com.",
} as const;

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

function isPublicHostname(hostname: string): boolean {
  if (hostname === "localhost" || hostname.endsWith(".localhost")) return false;
  if (hostname.startsWith("[")) return false; // IPv6 literal
  if (IPV4.test(hostname)) return false;
  return hostname.includes(".");
}

/** Validates a user-typed website address and normalizes it to a canonical URL string. */
export const websiteUrlSchema = z
  .string()
  .trim()
  .min(1, URL_MESSAGES.empty)
  .transform((value, ctx) => {
    const fail = (message: string) => {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    };

    let url: URL;
    try {
      url = new URL(HAS_SCHEME.test(value) ? value : `https://${value}`);
    } catch {
      return fail(URL_MESSAGES.unparseable);
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") return fail(URL_MESSAGES.protocol);
    if (url.username || url.password) return fail(URL_MESSAGES.credentials);
    if (!isPublicHostname(url.hostname)) return fail(URL_MESSAGES.notPublic);

    url.hash = "";
    return url.href;
  });

export type ParsedWebsiteUrl = { ok: true; url: string } | { ok: false; error: string };

export function parseWebsiteUrl(input: string): ParsedWebsiteUrl {
  const result = websiteUrlSchema.safeParse(input);
  if (result.success) return { ok: true, url: result.data };
  return { ok: false, error: result.error.issues[0]?.message ?? URL_MESSAGES.unparseable };
}

export const STRATEGIES = ["mobile", "desktop"] as const;
export type Strategy = (typeof STRATEGIES)[number];

/** Reads the `strategy` search param. Missing or unknown values fall back to mobile (case-sensitive). */
export function parseStrategy(raw: string | string[] | undefined): Strategy {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return (STRATEGIES as readonly string[]).includes(value ?? "") ? (value as Strategy) : "mobile";
}

/** The report URL contract: `/report?url=<encoded normalized URL>&strategy=<mobile|desktop>`. */
export function buildReportHref(url: string, strategy: Strategy): string {
  return `/report?${new URLSearchParams({ url, strategy })}`;
}

export type DeviceOption = { strategy: Strategy; label: "Mobile" | "Desktop"; href: string; current: boolean };

const DEVICE_LABEL = { mobile: "Mobile", desktop: "Desktop" } as const satisfies Record<Strategy, string>;

/** Report links for each device (mobile, then desktop). `url` must already be normalized by parseWebsiteUrl. */
export function deviceOptions(url: string, current: Strategy): DeviceOption[] {
  return STRATEGIES.map((strategy) => ({
    strategy,
    label: DEVICE_LABEL[strategy],
    href: buildReportHref(url, strategy),
    current: strategy === current,
  }));
}
