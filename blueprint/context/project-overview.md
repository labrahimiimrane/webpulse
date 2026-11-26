# WebPulse - Project Overview

<!-- blueprint:source-hash b3f01ec78d44d1806633de922b4b3950b5d9edaa6fffba92487c22e78d0ff03b -->

> A public website auditing tool that wraps Google PageSpeed Insights in a clear,
> professional SaaS-style report: scores, metrics, audits, and recommendations.

## Problem

Website owners and developers need a simple way to judge site quality across
performance, accessibility, SEO, and best practices. Existing auditing tools
dump overwhelming technical output on non-technical users. WebPulse presents the
same real analysis as clear scores, detailed results, and actionable fixes.

## Users

- Website owners and small businesses - understand quality at a glance.
- Web developers and freelancers - drill into audits and metrics.
- Digital agencies - evaluate client sites.

Single access tier: anonymous public visitors. No accounts in the MVP.

## Usage model

- **Reachability:** public, no authentication, no user accounts.
- **Input trust:** submitted URLs are untrusted. Validate with Zod, accept only
  `http:`/`https:`, normalize before analysis. Only publicly accessible sites are analyzed.
- **Secrets:** `PAGESPEED_API_KEY` stays server-side; never sent to the browser.
- **Integrity:** never invent audit results. Unavailable values render as
  "unavailable", never `0`. Lab and field data are never presented as equivalent.
- **External limits:** respect PageSpeed Insights quotas; handle API errors,
  timeouts, rate limits, and unavailable reports gracefully.
- **Persistence:** reports live only for the browser session.
- **Non-requirements (MVP):** auth, subscriptions, payments, scheduled
  monitoring, permanent report storage, database.

## Features

Build-plan order. Headline: **4-8** (real PageSpeed analysis) feeding **9-13**
(the report).

**Core website**
1. **Landing Page** - hero, explanation of WebPulse, how analysis works, features, footer.
2. **Website URL Input** - validated, normalized URL input that submits an analysis.
3. **Responsive Application Layout** - shared layouts, navigation, responsive structure.

**Website analysis**
4. **PageSpeed Insights API Integration** - server-side PSI client using the secret key.
5. **Analysis Request Handling** - mobile/desktop strategy, loading state, request validation, error handling, no duplicate submits.
6. **Audit Score Processing** - normalize the four category scores.
7. **Performance Metrics** - extract and display LCP, FCP, CLS, TBT, Speed Index.
8. **Core Web Vitals** - field CWV assessment when available; clearly separate lab vs field.

**Audit results**
9. **Audit Results Overview** - URL, metadata, four score cards, overall summary.
10. **Detailed Audit Results** - passed, failed, and opportunity audits.
11. **Audit Category Navigation** - group/navigate audits by the four categories.
12. **Audit Details** - expandable items with description, metric values, details.
13. **Recommendations** - why each issue matters, how to fix, docs links, prioritized by category.

**Report experience**
14. **Mobile and Desktop Reports** - switch device strategy and view that analysis.
15. **Analysis Session Management** - keep the current report for the session; run another analysis.

**Final improvements**
16. **Loading and Error States** - skeletons, empty states, clear API error feedback.
17. **Responsive Design Optimization** - refine desktop/tablet/mobile layouts, charts, tables.
18. **Accessibility and Performance** - keyboard nav, semantic HTML, image optimization, app perf.
19. **SEO and Metadata** - titles, descriptions, Open Graph, SEO structure.
20. **Deployment** - env vars and Vercel deploy.

**Post-MVP (out of MVP scope; would change the usage model above)**
21. PDF Report Export · 22. Analysis History · 23. Website Monitoring ·
24. Multiple Website Projects · 25. Shareable Reports · 26. User Authentication ·
27. Subscription Plans

## Data model

No database. Data comes from the PSI API, is normalized server-side, and is held
in the browser session. Shapes below are derived from section 4 and the features
that consume them. `null` means unavailable, never `0`.

### AnalysisRequest

- `url` (string) - user input; validated (http/https only) and normalized
- `strategy` (`"mobile" | "desktop"`)

### AnalysisReport

One per URL + strategy. Root object every report feature (6-15) reads.

- `requestedUrl` (string) - normalized submitted URL
- `finalUrl` (string) - final URL reported by PSI after redirects
- `strategy` (`"mobile" | "desktop"`)
- `analyzedAt` (ISO 8601 string) - analysis timestamp
- `scores` (CategoryScores)
- `labMetrics` (LabMetrics)
- `fieldData` (FieldData | null) - `null` when PSI has no field data
- `audits` (AuditResult[])
- `recommendations` (Recommendation[])

### CategoryScores

- `performance`, `accessibility`, `seo`, `bestPractices` (number 0-100 | null)
- Rating derived per score: `good` (green) / `needs-improvement` (orange) /
  `poor` (red) / `unavailable`

### LabMetrics (Lighthouse lab data)

Each is `Metric | null`: `lcp`, `fcp`, `cls`, `tbt`, `speedIndex`.

### Metric

- `value` (number) - numeric value in its native unit (ms, or unitless for CLS)
- `displayValue` (string) - PSI's formatted value
- `rating` (`good | needs-improvement | poor | unavailable`)
- `source` (`"lab" | "field"`) - required; keeps lab and field distinct

### FieldData (real-user / Core Web Vitals)

- `overallAssessment` (`passed | failed | null`)
- `metrics` (Record<string, Metric>) - only metrics PSI returned; `source: "field"`

### AuditResult

- `id` (string) - Lighthouse audit id
- `title`, `description` (string)
- `category` (`performance | accessibility | seo | bestPractices`)
- `score` (number 0-1 | null) - `null` for informative/not-applicable audits
- `status` (`passed | failed | opportunity | informative`)
- `displayValue` (string | null)
- `severity` (string | null) - only when PSI supplies it
- `details` (unknown | null) - PSI detail payload for expansion (feature 12)

### Recommendation

- `auditId` (string) - references `AuditResult.id`
- `category` (same enum as AuditResult)
- `title`, `whyItMatters`, `howToFix` (string)
- `priority` (number | null) - performance and accessibility issues ranked higher
- `docsUrl` (string | null)

### Session state

- Map of `strategy -> AnalysisReport` for the current URL, so feature 14 can
  switch device without losing the other report.

> Lock `AnalysisReport`, `Metric.source`, and the `null`-means-unavailable rule
> in features 4-6; features 7-15 depend on them.

> TODO: plans do not say how `whyItMatters`/`howToFix` are produced (PSI
> description text vs. app-authored copy) or how the overall summary is computed.

## Tech stack

- **Next.js (App Router)** - pages plus server route handlers that call PSI
- **TypeScript** - typed report shapes above
- **Tailwind CSS** - styling
- **shadcn/ui + Radix UI** - cards, tabs, accordions, skeletons, inputs
- **Lucide React** - icons
- **Recharts** - score and metric visualizations
- **Zod** - URL/request validation and PSI response parsing
- **Google PageSpeed Insights API** - the sole analysis source
- **Vercel** - hosting

## Monetization

Not in the MVP; the MVP is free. Future ideas: free tier with monthly limits,
Pro plan, saved history, monitoring, PDF export, white-label agency reports,
client/project management (build-plan 21-27).

## UI/UX

Modern, clean, minimal SaaS dashboard: professional typography, neutral palette
with one distinctive accent, clear hierarchy, consistent spacing, modern cards
and charts, subtle animations, fully responsive.

- `/` - Landing: hero, WebPulse explanation, URL input + "Analyze Website",
  how it works, features section, footer.
- Audit Results page - URL, date, device switcher, four score cards,
  performance metrics, Core Web Vitals, detailed audits, recommendations,
  category navigation. `> TODO: route path not named in the plans.`
- `/api/health` - health check.
- Analysis endpoint - server-side PSI proxy. `> TODO: route path not named.`

Score colors: green good, orange needs improvement, red poor, separate
unavailable state. Loading: progress feedback, skeletons, disabled resubmit,
clear error messages.

## Deployment

- **Host:** Vercel; Next.js full-stack app
- **Build:** `npm run build` · **Start:** `npm run start` · **Output:** Next.js default
- **Env vars:** `PAGESPEED_API_KEY` (server-only)
- **Database / storage:** none
- **Health check:** `/api/health`
- **Domain:** Vercel URL initially; custom domain optional

## Open questions

> Resolve in the plans, then re-run /overview.

- **Results route and API route names** are unspecified (e.g. `/report?url=...`
  vs. client-only state). This also decides whether a report survives a refresh.
- **Session storage mechanism** - "browser session" could mean in-memory React
  state or `sessionStorage`; feature 15 needs a decision.
- **`/api/health`** is required by section 8 but no build-plan feature owns it;
  likely feature 4 or 20.
- **Rate limiting** - "respect PSI usage limits": only handle 429s from Google,
  or also throttle per visitor? Matters for a public endpoint with a shared key.
- **Overlap to scope carefully:** loading/error handling appears in 5 and 16;
  mobile/desktop in 5 and 14; responsive work in 3 and 17; category grouping in
  10 and 11. Specs should draw clear boundaries.
- **Order:** feature 3 (shared layout) comes after 1 (landing page) and 2,
  which may mean reworking the landing page into the layout later.
- **Overall summary** (sections 3, 7; feature 9) - computation not defined.
- **Recharts usage** - which charts (score gauges, metric bars) is unspecified.
- **Accent color** not chosen; `/prototype` can settle it.
