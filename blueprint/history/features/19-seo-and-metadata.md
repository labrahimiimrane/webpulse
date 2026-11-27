# Feature: SEO and Metadata

**From build-plan:** feature 19
**Build attempt:** 1
**Branch:** feature/seo-and-metadata
**Status:** verified

## Goal

Give WebPulse real titles, descriptions, social previews, icons, `robots.txt`
and a sitemap, replacing the create-next-app placeholders ("Create Next App"
and the Next.js favicon).

The landing page should be discoverable and look right when shared. Report
pages should get useful titles but stay out of search indexes. Crawling a
report link would spend a real PageSpeed call on our shared key.

## In scope

- **Site URL helper, `lib/seo.ts`:**
  - `siteUrl(env)` gives:
    - `https://${VERCEL_PROJECT_PRODUCTION_URL}` when set. Vercel provides this
      automatically, and it switches to the custom domain once one is added.
    - otherwise `http://localhost:3000`
  - No new environment variable or configuration (deployment is feature 20).
- **Root metadata in `app/layout.tsx`:**
  - `metadataBase: new URL(siteUrl(process.env))`
  - `title: { default: "WebPulse: Free website performance, accessibility and SEO audits", template: "%s · WebPulse" }`
  - description: "Check your website's performance, accessibility, SEO and best
    practices with Google PageSpeed Insights, and get plain-language fixes you
    can act on today."
  - `applicationName`, `openGraph` (type `website`, `siteName`, `locale` `en_US`,
    `url: "/"`) and `twitter` (`summary_large_image`)
  - `alternates.canonical: "/"` on the landing page only
- **Per-route metadata:**
  - **`/report`:** `generateMetadata` reads `searchParams` and returns
    `robots: { index: false, follow: false }` always, plus:
    - valid URL: title `"<host> audit report"`, with the host from
      `parseWebsiteUrl` and `www.` kept as given, for example
      `"example.com audit report · WebPulse"`
    - invalid or missing URL: title `"Audit report"`
    - It **never calls PageSpeed** or the report cache. It's built only from
      the URL in the query.
  - **`/report/preview`:** title `"Report preview"`, plus `robots` noindex.
  - **not-found:** keeps "Page not found", which the template now renders as
    "Page not found · WebPulse".
- **Generated images (`next/og` `ImageResponse`, built in, no dependency):**
  - `app/opengraph-image.tsx`:
    - 1200 × 630 PNG with the WebPulse mark, the name and the hero line "Check
      your website's pulse in seconds"
    - indigo accent on a light background, matching the theme tokens
    - `alt` export
  - `app/icon.tsx` (32 × 32) and `app/apple-icon.tsx` (180 × 180): the white
    pulse mark on the primary indigo rounded square, matching the header logo
  - Delete `app/favicon.ico`, the Next.js default.
- **`app/robots.ts`:**
  - allow `/`, disallow `/report` and `/api/`
  - `sitemap: <siteUrl>/sitemap.xml`
  - Disallowing `/report` protects the PageSpeed quota. The noindex meta covers
    links that arrive by other routes.
- **`app/sitemap.ts`:** one entry, the landing page `/`, with no fake
  `lastModified`.
- **Tests:** `lib/seo.test.ts` for `siteUrl` and `reportTitle`.

## Out of scope

- JSON-LD structured data, a web manifest and PWA icons. The plan doesn't ask
  for them.
- Per-report Open Graph images. They would need report data, and so a
  PageSpeed call.
- Analytics, Search Console verification and custom-domain setup (feature 20
  or later).
- Changing any visible page copy.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- Not sensitive:
  - static metadata, generated images and crawl rules
  - the report title uses the already-validated host as React-escaped text, and
    makes no external call
  - Independent review isn't selected under `when-sensitive`.

## Build steps

- [x] **1. SEO helpers with tests, and root and route metadata**
  - Add `lib/seo.ts` (`siteUrl`, `reportTitle`) and `lib/seo.test.ts`.
  - Update `app/layout.tsx` metadata, and add `generateMetadata` to
    `app/report/page.tsx` and metadata to `app/report/preview/page.tsx`.
  - **Check first:** with `cacheComponents`, `generateMetadata` reading
    `searchParams` is allowed only because `/report` already renders dynamic
    content in `<Suspense>`. If the build raises the "metadata reads runtime
    data" error anyway, stop and report it. The fallback is a static "Audit
    report" title, and that's a spec change.
  - **Done when:**
    - `npm test` and lint pass
    - the build passes, with `/report` still partial prerender (◐)
    - the built `/` HTML (`.next/server/app/index.html`) contains `<title>`
      "WebPulse: Free website …", the description meta, `og:title`,
      `twitter:card` and a canonical link
    - with the dev server:
      - `/report?url=example.com` shows the title "example.com audit report ·
        WebPulse" and `<meta name="robots" content="noindex, nofollow">`
      - the page source shows no extra `[pagespeed]` call for metadata. Ask
        before loading, because the page body itself still analyzes.
      - `/report?url=localhost` shows "Audit report · WebPulse" with no
        PageSpeed call

- [x] **2. Open Graph image and icons**
  - Add `app/opengraph-image.tsx`, `app/icon.tsx` and `app/apple-icon.tsx`.
    Delete `app/favicon.ico`.
  - **Done when:**
    - the build passes and lists `/opengraph-image`, `/icon` and `/apple-icon`
      as static
    - the built `/` HTML references `og:image` (1200 × 630), `icon` and
      `apple-touch-icon`
    - with the dev server, `/opengraph-image`, `/icon` and `/apple-icon` render
      the brand mark, and the browser tab shows the new icon

- [x] **3. robots.txt and sitemap**
  - Add `app/robots.ts` and `app/sitemap.ts`.
  - **Done when:**
    - the build passes and lists `/robots.txt` and `/sitemap.xml` as static
    - the built files show `Disallow: /report`, `Disallow: /api/`, the sitemap
      line, and a single `<loc>` for `http://localhost:3000/` in a local build
    - lint and tests pass
  - **Result:**
    - Build output confirms the landing head tags, the static icons, Open
      Graph image, robots and sitemap, and "Page not found · WebPulse".
    - On the dev server, the user confirmed "Audit report · WebPulse" with
      `noindex, nofollow` on `/report?url=localhost`, and the new tab icon.
    - The `example.com` title (a live PageSpeed call) wasn't checked live; it's
      covered by `seo.test.ts`.
    - Also added `components/brand/PulseMark.tsx`, shared by the three
      generated images.

## Files / areas

- New:
  - `lib/seo.ts`, `lib/seo.test.ts`
  - `app/opengraph-image.tsx`, `app/icon.tsx`, `app/apple-icon.tsx`
  - `app/robots.ts`, `app/sitemap.ts`
- Edited:
  - `app/layout.tsx` (metadata only)
  - `app/report/page.tsx` (`generateMetadata`)
  - `app/report/preview/page.tsx` (metadata)
- Deleted: `app/favicon.ico`
- Reused: `parseWebsiteUrl`, and the theme colours. Copy the hex values from
  `globals.css` into the image components, because `ImageResponse` can't read
  CSS variables.

## Data / contracts

```ts
// lib/seo.ts (pure)
export function siteUrl(env: { VERCEL_PROJECT_PRODUCTION_URL?: string }): string;
// "https://<host>" without a trailing slash, or "http://localhost:3000".
export function reportTitle(rawUrl: string | string[] | undefined): string;
// "<host> audit report" for a valid URL (host from parseWebsiteUrl), else "Audit report".
```

- `siteUrl` trims the variable and treats an empty string as unset. A value
  that already has a protocol is used as is, without doubling `https://`.
- `reportTitle` takes the first array item when `rawUrl` is an array, matching
  the page.

## Testing

- Vitest, `lib/seo.test.ts`:
  - `siteUrl`: unset, empty, a host, a host with `https://`, and whitespace
  - `reportTitle`: valid (`example.com` → "example.com audit report", and
    `https://www.example.com/path?q=1` → "www.example.com audit report"),
    `localhost`, empty, `undefined`, and an array
  - The existing 439 tests stay green.
- Build output checks: grep the built HTML, `robots.txt.body` and
  `sitemap.xml.body` under `.next/server/app/`.
- Dev-server checks for the report title and noindex, the generated images and
  the favicon. No browser harness is declared.

## Notes for the AI

- `generateMetadata` on `/report` must not import `lib/pagespeed/cached.ts`
  or the client. It parses only the query, so metadata never doubles the
  PageSpeed calls.
- Titles render through Next's metadata, which escapes text. The host comes
  from `parseWebsiteUrl`, so it's already validated.
- The `ImageResponse` JSX supports only flexbox and inline styles. Draw the
  pulse mark as an inline `<svg>` path, using the Lucide `Activity` path data,
  rather than importing `lucide-react`.
- Keep the root `title.default` under about 60 characters if practical, and
  the description under 160.
- `app/report/preview/page.tsx` already 404s outside development. Its
  metadata is belt-and-braces.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":9039,"specSha256":"77872635cae2aa4f2fc1de74e56b25a51db0bc71e0ca9cc3ab3a87c828fdc165","branch":"refs/heads/feature/seo-and-metadata","head":"79aae9711369c6b701afa6704ba30b8bc9ea763b","baseRef":"refs/heads/main","baseCommit":"79aae9711369c6b701afa6704ba30b8bc9ea763b","sourceTree":"9b889da6ac9d132d96121aeb5c36b546b936f20d","landing":"local-merge","absentOptional":[]} -->

## Try it now

With `npm run dev` running:

- Open `/opengraph-image` to see the share card.
- Open `/robots.txt` (disallows `/report` and `/api/`) and `/sitemap.xml` (landing page only).
- Open `/report?url=localhost`. The tab reads "Audit report · WebPulse", and the source has `noindex, nofollow`.
- The browser tab shows the indigo pulse icon.
