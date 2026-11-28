const FALLBACK = "/";

/**
 * Turns an untrusted `redirect_url` query value into a same-origin path that is safe to
 * navigate to after sign-in. Anything else (other origins, protocol-relative `//host`,
 * backslashes, non-http schemes, empty input) falls back to the home page.
 */
export function safeReturnPath(raw: string | null | undefined, siteOrigin: string): string {
  if (!raw) return FALLBACK;
  const value = raw.trim();
  // Browsers treat "\" like "/", so "/\evil.com" would leave the site. Control characters are
  // stripped by URL parsing and can hide a scheme, so both are rejected outright.
  if (!value || value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) return FALLBACK;

  let base: URL;
  let url: URL;
  try {
    base = new URL(siteOrigin);
    url = new URL(value, base);
  } catch {
    return FALLBACK;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return FALLBACK;
  if (url.origin !== base.origin) return FALLBACK;
  // A relative value must be a plain path: "//host" resolves to another origin above, but
  // "evil" or "?x" would resolve against the current page, so require a leading slash.
  if (!/^https?:\/\//i.test(value) && !value.startsWith("/")) return FALLBACK;

  return `${url.pathname}${url.search}${url.hash}`;
}
