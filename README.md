# WebPulse

WebPulse is a free website audit tool. Enter a public website address and get
clear scores for performance, accessibility, best practices and SEO, along
with lab metrics, real-user Core Web Vitals (when Google has them), every audit
grouped by category, and plain-language fixes. It runs on Next.js 16 and uses
the Google PageSpeed Insights API on the server.

## Requirements

- Node.js 20.9 or newer (required by Next.js 16)
- A Google PageSpeed Insights API key (see [Environment](#environment))

## Getting started

```bash
npm install
cp .env.example .env.local   # then add your API key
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

The quickest way to create the key is the **Get a Key** button on
[Google's PageSpeed Insights get-started page](https://developers.google.com/speed/docs/insights/v5/get-started):
choose a new project, then copy the `AIza…` key. To create it in the Console
instead:

1. In [Google Cloud Console](https://console.cloud.google.com/), open
   **APIs & Services → Library** and enable **PageSpeed Insights API**.
2. Open **APIs & Services → Credentials → Create credentials → API key**.
   Use an **API key** (it starts with `AIza` and is 39 characters long),
   not an OAuth client ID.
3. Optionally limit it under **API restrictions** to the PageSpeed Insights
   API. Leave **Application restrictions** at **None**: the app calls Google
   from its server, so referrer and IP restrictions block it.
4. Put it in `.env.local` as `PAGESPEED_API_KEY=AIza...` (no quotes).

## Deploy to Vercel

1. Import the repository in Vercel. The Next.js preset works as is: build
   command `npm run build`, default output.
2. Under **Settings → Environment Variables**, add `PAGESPEED_API_KEY` for
   **Production** (and Preview if you use preview deployments).
3. **Redeploy** after adding or changing any variable. Existing deployments
   keep the values they were built with.
4. The site URL used in metadata, `robots.txt` and the sitemap comes from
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
| Analysis is temporarily unavailable | `PAGESPEED_API_KEY` is missing, or Google rejected it (log shows `status: 400`/`403`) | Check the key is an `AIza…` API key for a project with the PageSpeed Insights API enabled, set for the right Vercel environment, then redeploy |
| Too many analyses right now | The PageSpeed quota for the key is used up (HTTP 429) | Wait, or raise the quota in Google Cloud Console |
| The analysis took too long | Google didn't finish within 60 s | Retry, or try the other device |
| We couldn't load this page | Google couldn't load the analyzed site | Check the site is public and loads in a browser |
| The analysis service had a problem, and it appears instantly every time | Google denied the key access to the PageSpeed service (Google's `PERMISSION_DENIED`; log shows `kind: 'upstream', status: 403`) | In the key's Google Cloud project, enable **PageSpeed Insights API**. Check that the key's **API restrictions** include it and that billing or org policy doesn't block it. Then retry; no redeploy is needed if the key itself didn't change |
| The analysis service had a problem / We got an unexpected result | A temporary error from Google | Retry in a moment |
| This report link doesn't contain a valid website address | The `url` in the link is missing, private (like `localhost`) or malformed | Start again from the homepage |

## Development notes

- `/report/preview` renders a full report from a local fixture without calling
  PageSpeed. It exists only in development and returns 404 in production.
- Reports live at `/report?url=<encoded URL>&strategy=mobile|desktop`.
- The project follows the AI Blueprint workflow. See `AGENTS.md`.
