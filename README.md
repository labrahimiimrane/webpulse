# WebPulse

WebPulse is a free website audit tool. Enter a public website address and get
clear scores for performance, accessibility, best practices and SEO, along with
lab metrics, real-user Core Web Vitals (when Google has them), every audit
grouped by category, and plain-language fixes you can act on.

## About

Tools like Lighthouse and PageSpeed Insights are powerful, but their reports are
long and technical. WebPulse runs the same real Lighthouse audit through the
Google PageSpeed Insights API and turns the result into a report that explains
what matters, why it matters and what to fix first.

It's built for:

- **Website owners** who want to know whether their site is fast, accessible and
  easy to find, without reading raw audit output.
- **Developers** who want a quick, shareable check of a page on mobile and
  desktop, and a record of how it changes over time.
- **Agencies and freelancers** who look after several client websites and need
  to group them, watch them and share results with clients.

Everything about analyzing a website works without an account. Signing in adds
a private workspace: saved history, trends, projects, daily monitoring and
shareable report links.

## Key features

- **One-click analysis** of any public URL, for mobile or desktop, with scores
  for Performance, Accessibility, Best Practices and SEO.
- **Plain-language recommendations:** a summary of what needs attention, plus
  every failed audit and opportunity with an explanation and estimated savings.
- **Lab metrics and Core Web Vitals:** LCP, FCP, TBT, CLS and Speed Index from
  the Lighthouse run, and real-user field data from Chrome (page or whole site)
  when Google has enough traffic.
- **PDF export** of any report, with a print layout that stays light.
- **History:** recent analyses are kept in the browser when signed out, and in
  your account (the newest 50) when signed in.
- **Performance trends:** every saved run of a website and device in one table,
  with the change in each score and metric since the previous run.
- **Accounts** with email and password or Google, through Clerk.
- **Private workspace:** signed-in analyses are saved to Postgres and visible
  only to their owner.
- **Daily monitoring:** up to 3 websites checked automatically every day by a
  Vercel Cron job, with their own run history.
- **Projects:** group up to 10 websites in each of up to 5 projects (for
  example, one per client) and see their latest scores at a glance.
- **Shareable reports:** a read-only link to a saved report that anyone can open
  for 30 days, never shows who shared it, and can be revoked at any time.
- **Light, Dark and System theme,** remembered in the browser and applied
  before the page paints.
- **Responsive layout** with a burger menu on small screens.

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org/) (App Router, Cache Components, Server Actions) |
| UI | [React 19](https://react.dev/), [TypeScript](https://www.typescriptlang.org/) |
| Styling | [Tailwind CSS 4](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/) and [Radix UI](https://www.radix-ui.com/) primitives, [Lucide](https://lucide.dev/) icons |
| Validation | [Zod](https://zod.dev/) for API responses, form input and stored data |
| Authentication | [Clerk](https://clerk.com/) with custom sign-in and sign-up forms |
| Database | [Prisma 7](https://www.prisma.io/) with [Neon](https://neon.tech/) serverless Postgres |
| Analysis data | [Google PageSpeed Insights API](https://developers.google.com/speed/docs/insights/v5/get-started) (Lighthouse) |
| Testing | [Vitest](https://vitest.dev/) |
| Hosting | [Vercel](https://vercel.com/), including Vercel Cron for daily monitoring |

## Screenshots

### Home, light and dark

![WebPulse home page in the light theme, with the URL field and the Mobile and Desktop switch](docs/screenshots/home-light.png)

![WebPulse home page in the dark theme](docs/screenshots/home-dark.png)

### Analysis report

![An analysis report showing lab metrics and the Core Web Vitals assessment with field data](docs/screenshots/report.png)

### History and performance trend

![The performance trend for one website on mobile: six saved runs with the change in each score](docs/screenshots/history-trend.png)

### Projects

![A project page listing two websites with their latest mobile and desktop scores](docs/screenshots/projects.png)

### Shared report

![A read-only shared report with its expiry notice and the four category scores](docs/screenshots/shared-report.png)

### Mobile menu

![The site on a phone-sized screen with the burger menu open, listing How it works, Features, History and Projects](docs/screenshots/mobile-menu.png)

## Project structure

```text
app/                  Routes (App Router)
  page.tsx            Home page and URL form
  report/             Live analysis report
  history/            Saved analyses and performance trends
  projects/           Project list and project pages (signed in)
  account/            Account page: monitoring and shared links (signed in)
  shared/[token]/     Public read-only shared reports
  api/health/         Health check
  api/cron/monitor/   Daily monitoring job (Vercel Cron)
  sign-in/, sign-up/  Custom Clerk forms
components/           UI grouped by area (landing, report, history, projects,
                      account, auth, layout) plus shared ui primitives
lib/
  pagespeed/          PageSpeed client, response schema, error copy, fixture
  report/             Report view models, history and trend logic
  workspace/          Prisma access: saved analyses, monitors, projects, shares
  auth/               Auth helpers
  theme.ts            Theme preference and the pre-paint script
prisma/               Schema and migrations
docs/screenshots/     Images used in this README
```

Tests sit next to the code they cover as `*.test.ts`.

## Requirements

- Node.js 20.9 or newer (required by Next.js 16)
- A Google PageSpeed Insights API key (see [Environment](#environment))
- A Clerk application (publishable and secret keys)
- A Postgres database, such as Neon, for signed-in features

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in the values
npx prisma migrate deploy    # creates the tables in DATABASE_URL
npm run dev                  # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server at http://localhost:3000 |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm test` | Vitest, single run (tests sit next to source as `*.test.ts`) |
| `npm run test:watch` | Vitest in watch mode |

## Environment

| Variable | Required | Notes |
| --- | --- | --- |
| `PAGESPEED_API_KEY` | Yes | Server-only. Never sent to the browser or written to logs. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes (build) | Clerk publishable key. Public by design. |
| `CLERK_SECRET_KEY` | Yes (build) | Clerk secret key. Server-only. |
| `CRON_SECRET` | Yes (monitoring) | Protects the daily monitoring job. Generate with `openssl rand -hex 32`. Server-only, never logged. Without it, the job refuses to run. |
| `CLERK_WEBHOOK_SIGNING_SECRET` | Yes (account deletion) | Verifies the Clerk webhook that deletes a deleted account's data. Copy it from the endpoint in the Clerk Dashboard. Server-only, never logged. Without it, the webhook refuses every request. |
| `DATABASE_URL` | Yes (signed-in saving) | Postgres connection string (Neon). Server-only, never logged. Without it, reports still work but signed-in users' history shows as unavailable. |

**PageSpeed API key.** The quickest way to create the key is the **Get a Key**
button on
[Google's PageSpeed Insights get-started page](https://developers.google.com/speed/docs/insights/v5/get-started):
choose a new project, then copy the key (it starts with `AIza`). To create it in
the Console instead:

1. In [Google Cloud Console](https://console.cloud.google.com/), open
   **APIs & Services → Library** and enable **PageSpeed Insights API**.
2. Open **APIs & Services → Credentials → Create credentials → API key**.
   Use an **API key** (it starts with `AIza` and is 39 characters long),
   not an OAuth client ID.
3. Optionally limit it under **API restrictions** to the PageSpeed Insights
   API. Leave **Application restrictions** at **None**: the app calls Google
   from its server, so referrer and IP restrictions block it.
4. Put it in `.env.local` as `PAGESPEED_API_KEY=` followed by the key (no quotes).

**Accounts (Clerk).** Accounts are optional: every analysis feature works signed
out, and only `/account` and `/projects` need a session. Create an application
in the [Clerk Dashboard](https://dashboard.clerk.com/), then copy its publishable
and secret keys from **API keys** into `.env.local`. The build fails without
them.

**Database (Postgres + Prisma).** Signed-in users' analyses are saved to
Postgres (the newest 50 per account); signed out, History stays in the browser.
Put a Postgres connection string (for example from [Neon](https://neon.tech/))
in `.env.local` as `DATABASE_URL`, then create the tables:

```bash
npx prisma migrate deploy   # applies prisma/migrations to DATABASE_URL
```

`npm install` runs `prisma generate` automatically. After changing
`prisma/schema.prisma`, create a migration with `npx prisma migrate dev --name <change>`.

**Projects.** Signed-in users can group websites into up to 5 projects of 10
websites each at `/projects` (for example, one per client). A project page shows
each website's latest saved scores for mobile and desktop, taken from the
account's history (manual and automatic runs), with links to the saved report,
its trend and a fresh analysis. It makes no PageSpeed calls on its own. Deleting
a project removes its website list only; saved analyses and monitors stay.

**Shareable reports.** Signed-in users can share a saved report from History
with **Share**. The link (`/shared/<token>`, a 256-bit random token) shows a
read-only copy of that report to anyone who has it for 30 days, never shows who
shared it, makes no PageSpeed calls, and is hidden from search engines. Each
account can have 20 active links; copy or revoke them on `/account`.

**Monitoring (Vercel Cron).** Signed-in users can monitor up to 3 websites from
`/account`. `vercel.json` schedules `GET /api/cron/monitor` once a day at 06:00
UTC (Vercel's Hobby plan allows at most one run a day). The route only runs with
`Authorization: Bearer <CRON_SECRET>`; Vercel sends that header automatically
when `CRON_SECRET` is set for the deployment. Each run checks the monitors that
weren't checked in the last 20 hours, a few at a time, for about 3 minutes, and
stops early on a PageSpeed rate limit. Automatic runs keep their own newest 30
per website and device (and at most 180 per account, so runs of websites you
stopped monitoring age out). To run it by hand (locally or against a
deployment):

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/monitor
```

It answers with counts only, for example
`{"checked":2,"saved":2,"failed":0,"skipped":0,"stoppedEarly":false}`.

**Account deletion (Clerk webhook).** When someone deletes their account, Clerk
calls `POST /api/webhooks/clerk` and WebPulse deletes everything that account
owns: share links first (so they stop working at once), then monitors, saved
analyses and projects. To set it up:

1. In the [Clerk Dashboard](https://dashboard.clerk.com/), open **Webhooks**,
   add the endpoint `https://<your domain>/api/webhooks/clerk` and subscribe it
   to the `user.deleted` event.
2. Copy the endpoint's signing secret (it starts with `whsec_`) into
   `.env.local` and your Vercel environment as `CLERK_WEBHOOK_SIGNING_SECRET`,
   then redeploy.

The route checks Clerk's signature on every request and answers 400 when it
doesn't match, 503 when the secret isn't set, and 500 when the database fails
(Clerk then retries; deleting again is harmless). Its log line holds counts
only, never the user id.

## Deploy to Vercel

1. Import the repository in Vercel. The Next.js preset works as is: build
   command `npm run build`, default output.
2. Under **Settings → Environment Variables**, add `PAGESPEED_API_KEY`,
   `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `DATABASE_URL`,
   `CRON_SECRET` and `CLERK_WEBHOOK_SIGNING_SECRET` for **Production** (and Preview if you use preview
   deployments). Use keys from a Clerk **production** instance for Production.
   Add them **before** pushing a commit that Vercel deploys, or that build
   fails.
3. Apply database migrations to the production database with
   `npx prisma migrate deploy` (with `DATABASE_URL` pointing at it) before
   deploying a commit that adds one.
4. **Redeploy** after adding or changing any variable. Existing deployments
   keep the values they were built with.
5. The site URL used in metadata, `robots.txt` and the sitemap comes from
   Vercel's `VERCEL_PROJECT_PRODUCTION_URL` automatically, and it follows a
   custom domain once you add one. No extra variable is needed.

## Operations

- **Health check:** `GET /api/health` returns `{"status":"ok"}`. It makes no
  PageSpeed call and reveals no configuration, so it's safe for uptime
  monitors.
- **Caching:** a successful report is cached on the server for 10 minutes per
  URL and device (`'use cache: remote'`; Vercel provides the cache store).
  **Re-run analysis** skips the cache for that report. Failures are never
  cached.
- **Quota:** every uncached report costs one PageSpeed call. `robots.txt`
  disallows `/report` and report pages are `noindex`, so search crawlers
  don't spend the quota.
- **Logs:** failures log one line, such as `[pagespeed] { kind: 'timeout' }`,
  with an HTTP status when Google sent one. The key, request headers and
  response bodies are never logged.

## Troubleshooting

| On-screen message | Likely cause | Fix |
| --- | --- | --- |
| Vercel build fails with a missing Clerk publishable key | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` or `CLERK_SECRET_KEY` isn't set for that Vercel environment | Add both Clerk keys under Settings → Environment Variables, then redeploy |
| Analysis is temporarily unavailable | `PAGESPEED_API_KEY` is missing, invalid (log shows `status: 400`), or not allowed to use PageSpeed (log shows `status: 403`: the API isn't enabled in the key's project, the key's API restrictions exclude it, or an org policy or billing blocks it) | Check the key is an API key starting with `AIza` (not an OAuth client secret) for a project with the **PageSpeed Insights API** enabled and no application restrictions. If in doubt, create a fresh one with **Get a Key** (see [Environment](#environment)). Set it for the right Vercel environment, then redeploy |
| Monitored websites say "Not checked yet" after 06:00 UTC | `CRON_SECRET` isn't set for Production (the job answers 503), the cron isn't registered, or the run stopped on a rate limit (the log shows `Monitor run:` with `stoppedEarly: true`) | Set `CRON_SECRET` for Production and redeploy, then check **Settings → Cron Jobs** in Vercel and the function log |
| Your saved analyses couldn't be loaded (signed in) | `DATABASE_URL` is missing or wrong for that environment, the database is unreachable, or migrations weren't applied (the log shows `Account history request failed` with a Prisma code such as `P1001` or `P2021`) | Set `DATABASE_URL` for that Vercel environment, run `npx prisma migrate deploy` against it, then redeploy |
| Too many analyses right now | The PageSpeed quota for the key is used up (HTTP 429) | Wait, or raise the quota in Google Cloud Console |
| The analysis took too long | Google didn't finish within 60 s | Retry, or try the other device |
| We couldn't load this page | Google couldn't load the analyzed site | Check the site is public and loads in a browser |
| The analysis service had a problem / We got an unexpected result | A temporary error from Google | Retry in a moment |
| This report link doesn't contain a valid website address | The `url` in the link is missing, private (like `localhost`) or malformed | Start again from the homepage |

## Development notes

- `/report/preview` renders a full report from a local fixture without calling
  PageSpeed. It exists only in development and returns 404 in production.
- Reports live at `/report?url=<encoded URL>&strategy=mobile|desktop`.
- The project follows the AI Blueprint workflow. See `AGENTS.md`. The
  `blueprint/` and `prototypes/` folders are local only and are not part of the
  repository.
