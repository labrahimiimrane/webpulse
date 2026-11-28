# WebPulse - Project Overview

<!-- blueprint:source-hash 0068656b80bb10a961bef12e587cf6834c79c5b841d4bb72721829151bea4942 -->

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

MVP: a single access tier, anonymous public visitors. Post-MVP (feature 26):
optional signed-in users with a private workspace; anonymous use stays fully supported.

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
- **Accounts (post-MVP, 26):** optional, via Clerk. Every analysis feature works
  signed out. User data is scoped to the signed-in Clerk user id, never a
  client-supplied id.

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
    - 15a. **Report Caching and Re-run** - cache successful analyses on the server for 10 minutes; re-run a fresh one.
    - 15b. **Run Another Analysis** - header URL form and a recent-analyses list for the browser session.

**Final improvements**
16. **Loading and Error States** - skeletons, empty states, clear API error feedback.
17. **Responsive Design Optimization** - refine desktop/tablet/mobile layouts, charts, tables.
18. **Accessibility and Performance** - keyboard nav, semantic HTML, image optimization, app perf.
19. **SEO and Metadata** - titles, descriptions, Open Graph, SEO structure.
20. **Deployment** - env vars and Vercel deploy.

**Post-MVP enhancements** (beyond the MVP usage model above; see Open questions)
21. **PDF Report Export** - export an audit report as a professional PDF.
22. **Analysis History** - save and revisit previous audit reports.
23. **Website Monitoring** - scheduled recurring audits and performance over time.
    - 23a. **Performance Trends** - score and lab-metric trends per site and device from saved history; one-click re-check.
    - 23b. **Scheduled Monitoring** - recurring server-side audits; needs accounts (26) and a database.
24. **Multiple Website Projects** - organize audits for multiple websites.
25. **Shareable Reports** - shareable report links for clients and team members.
26. **User Authentication** - accounts and private user workspaces.
    - 26a. **Accounts and Sign-in** - optional Clerk sign up/in/out, account menu, protected account page.
    - 26b. **Private Workspace** - save analyses to the signed-in account (Postgres + Prisma) and show them in History.

## Data model

No database in the MVP. Data comes from the PSI API, is normalized server-side,
and is held in the browser. Post-MVP 26b adds Postgres (Prisma) for account-owned
saved analyses keyed by the Clerk user id (`clerkUserId`); its schema is defined
by the 26b spec. Shapes below are derived from section 4 and the features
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
- **Clerk** (post-MVP, 26a) - optional accounts and sessions
- **Postgres + Prisma** (post-MVP, 26b) - account workspace storage

## Monetization

Not in the MVP; the MVP is free. Future ideas: free tier with monthly limits,
Pro plan, saved history, monitoring, PDF export, white-label agency reports,
client/project management. Build-plan 21-26 cover export, history, monitoring,
projects, sharing and accounts; no build-plan item covers the free/Pro tiers.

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
- **Env vars:** `PAGESPEED_API_KEY` (server-only); post-MVP `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`,
  `CLERK_SECRET_KEY` (26a) and `DATABASE_URL` (26b)
- **Database / storage:** none in the MVP; hosted Postgres from 26b
- **Health check:** `/api/health`
- **Domain:** Vercel URL initially; custom domain optional

## Open questions

> Resolve in the plans, then re-run /overview.

- **Persistence vs. feature 22.** Plan sections 4 and 9 say reports do not persist
  after the browser session and list permanent report storage as a non-requirement.
  Feature 22 (Analysis History) saves and revisits past reports. Its spec chose
  browser-local storage (IndexedDB, last 20, no server or database). Record this
  post-MVP change in sections 4 and 9.
- **Post-MVP features vs. the usage model.** Accounts (Clerk) and Postgres are now
  planned for 26. Scheduled jobs (23b), projects (24) and shareable links (25)
  still have no data, retention or deployment decisions in sections 4, 8 and 9.
- **Monetization vs. build plan.** Section 6 lists free and Pro tiers with
  analysis limits; feature 27 (Subscription Plans) was removed from the build
  plan, so no item delivers them.
- **Recharts.** Section 5 lists Recharts for charts, but no feature uses it and
  the dependency was removed (finding F-12). Drop it from section 5 or name the
  charts that need it.
- **Decided in feature specs, not yet in the plans:** the results route is
  `/report?url=<url>&strategy=<mobile|desktop>` (survives refresh); the recent list
  uses `sessionStorage` (15b); `/api/health` exists; the summary is built from the
  four category ratings (9); `whyItMatters`/`howToFix` are app-authored for
  curated audits and PSI's description otherwise (13).
- **Rate limiting** - "respect PSI usage limits": only Google 429s are handled.
  Per-visitor throttling for the public endpoint with a shared key is undecided.
