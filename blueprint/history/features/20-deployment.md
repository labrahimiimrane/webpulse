# Feature: Deployment

**From build-plan:** feature 20
**Build attempt:** 1
**Branch:** feature/deployment
**Status:** verified

## Goal

Make WebPulse's Vercel deployment documented, reproducible and **verified end
to end in production**. You've already deployed to Vercel, but reports
currently fail with "Analysis is temporarily unavailable" (`not_configured`).
A local check on 2026-11-27 showed why: the configured `PAGESPEED_API_KEY` is
not a Google API key (72 characters, no `AIza` prefix), and Google answered
`400 API_KEY_INVALID`.

This feature ships the setup docs and runs the first live check of the
`/report` route, which has never been run against real PageSpeed data.

## Prerequisite (your action, outside the code)

A valid PageSpeed Insights API key:
- an `AIza…` key of 39 characters, from a Google Cloud project with the
  PageSpeed Insights API enabled
- no HTTP-referrer or IP application restriction
- set as `PAGESPEED_API_KEY` in `.env.local` and in Vercel (**Production**),
  followed by a **Redeploy**

Step 1 can be built without it. Steps 2 and 3 can't pass until it's in place.

## In scope

- **`.env.example`** (committed):
  - `PAGESPEED_API_KEY=` with a comment on where to create the key, the
    expected `AIza…` shape, and the "no application restriction" note
  - Add `!.env.example` to `.gitignore`, which currently ignores `.env*`.
    Keep every other env file ignored.
- **`README.md`** rewrite, replacing the create-next-app boilerplate with:
  - what WebPulse is (one paragraph)
  - requirements (Node 20.9+, which Next 16 requires), and the commands from
    `AGENTS.md`
  - **Environment:** `PAGESPEED_API_KEY`, how to create it, and that it's
    server-only and never sent to the browser
  - **Deploy to Vercel:**
    - import the repo with the Next.js preset and the default build and output
    - set the variable for Production (and Preview if wanted)
    - redeploy after any env change
    - the site URL comes from Vercel's `VERCEL_PROJECT_PRODUCTION_URL`
      automatically (feature 19)
  - **Operations:**
    - `/api/health` for uptime checks
    - successful reports are cached for 10 minutes (`use cache: remote`,
      provided by Vercel)
    - Re-run skips the cache
    - `/report` is disallowed in `robots.txt` to protect the quota
  - **Troubleshooting:** a table mapping each on-screen error to its cause and
    fix, including "Analysis is temporarily unavailable" (key missing or
    invalid, or no redeploy after changing it) and "Too many analyses right
    now" (quota)
  - development notes: `/report/preview` (development only) and `npm test`
- **Live production verification** on the deployed URL, run by you with the
  valid key. Record the results in this spec:
  - the checklist is under Build steps, step 2
  - the deployment URL is recorded; it's public, not a secret
- **Config repair only if verification needs it**, for example `maxDuration`
  if Vercel rejects 90 s on your plan. Anything that's a code defect is
  recorded and routed to `/fix`, not patched here.

## Out of scope

- Custom-domain DNS changes. The domain is optional per the plan and lives in
  your Vercel and DNS accounts.
- CI pipelines, preview-deployment protection, analytics and monitoring
  services.
- Per-visitor rate limiting (the overview's open question). Stays a later
  decision.
- Fixing the open P3 findings (F-05 to F-11). That's a separate `/fix` pass,
  though F-11 is worth doing soon after launch.
- Deleting `prototypes/`. You chose to keep them earlier.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- **Sensitivity:** this feature documents a secret's setup but never handles
  its value. No code path changes.
  - `.env.example` must hold an empty value only.
  - The `.gitignore` change must keep `.env.local` ignored, and step 1 checks
    this.
  - Independent review isn't selected under `when-sensitive`.
  - Never print, log, commit or paste the key. Your report from step 2
    shouldn't include it either.

## Build steps

- [x] **1. Deployment docs and env template**
  - Add `.env.example`, add the `.gitignore` exception, and rewrite
    `README.md` per In scope.
  - **Done when:**
    - `git check-ignore .env.local` still reports it ignored
    - `git check-ignore .env.example` reports nothing
    - `.env.example` contains no value after `=`
    - every README command and error message matches the code: the commands in
      `package.json`, the error titles in `lib/pagespeed/error-copy.ts`, and
      `/api/health` and `/report/preview` as they exist
    - lint, tests and build pass

- [x] **2. Live production verification**
  - You run this on the production URL after redeploying with the valid key.
    Report each item as pass or fail:
    1. `/api/health` → `{"status":"ok"}`.
    2. `/` loads with the title "WebPulse: Free website …". The page source has
       an `og:image` and canonical pointing at the **production host**, not
       localhost.
    3. `/robots.txt` and `/sitemap.xml` show the production host.
    4. `/report/preview` → 404.
    5. `/report?url=example.com&strategy=mobile` shows a **full report**: all
       sections render, nothing reads "Create Next App", and nothing is
       unstyled.
    6. Switching to **Desktop** loads the desktop report.
    7. Reloading the mobile report within 10 minutes returns almost instantly,
       a cache hit. "Re-run analysis" then fetches a fresh one, and the
       "Analyzed … ago" age resets.
    8. "Analyze another website" with `localhost` shows the inline error. A
       second real URL then shows "Recent analyses (1)".
    9. `/report?url=localhost` shows the invalid-link card with no PageSpeed
       call.
    10. In Vercel → Logs, there's no line containing the key, and
        `[pagespeed]` appears only for failures. Also note the report
        function's duration on a cache miss.
  - **Done when:**
    - items 1 to 10 pass, and the deployment URL and the date are recorded here
    - or each failure is recorded with its cause, and any code defect is
      logged for `/fix`
  - **Verification record (2026-11-27, https://webpulse-zeta.vercel.app):**
    - All 10 items pass on production deployment
      `webpulse-l84h83sah` (redeployed by you with a new key created through
      the PageSpeed "Get a Key" flow). The key was never printed.
    - **Item 1, pass:** `/api/health` returns 200 `{"status":"ok"}` (curl).
    - **Item 2, pass:** title, canonical, `og:url` and `og:image` are on the
      production host (curl).
    - **Item 3, pass:** robots rules and the sitemap use the production host
      (curl).
    - **Item 4, pass:** `/report/preview` returns 404 (curl).
    - **Item 5, pass:** example.com mobile returns a full report with no
      "Create Next App" (curl). Your screenshot of imranelabrahimi.me shows a
      styled report. Playwright showed every section for example.org: scores,
      lab metrics, field Core Web Vitals, audit tabs and recommendations.
    - **Item 6, pass:** the desktop report for example.com returned 200 with
      lab data, 8.4 s on a cache miss.
    - **Item 7, pass:**
      - The cache hit worked: a mobile reload took 0.6 s versus a cache miss.
      - In Playwright, "Re-run analysis" showed "Re-running…", then moved the
        analysis time from 7:42 to 7:43 PM UTC with "Analyzed just now".
    - **Item 8, pass:**
      - `localhost` showed the inline error "Enter a public website address,
        like example.com.", with no navigation.
      - `example.com` then loaded its report with "Recent analyses (1)".
    - **Item 9, pass:** the invalid-link card, "Audit report · WebPulse" and
      noindex (curl).
    - **Item 10, pass (checked with `vercel logs`):**
      - No log record contains the key or `AIza`.
      - The new deployment logged no `[pagespeed]` line for successful
        reports.
      - `[pagespeed] { kind: 'upstream', status: 403 }` appears only on the
        old deployment's failed requests.
      - Cache-miss report time end to end was about 8 to 10 s (first byte
        0.18 s, streamed).
    - **Observations, not failures:**
      - One early example.com mobile miss took over 120 s on the client side,
        but the result was cached and a later fresh miss took 10 s. This was
        likely a slow PageSpeed run.
      - The old deployment logged `VercelRemoteCacheHandler: Failed to set …`
        next to its failing requests. Cache hits work on the new deployment,
        so no action is needed.
    - **Wrap-up (step 3):** `.env.example` had been overwritten by the Vercel
      CLI with an old key and a `VERCEL_OIDC_TOKEN`. It was never committed.
      The empty template is restored. The README now documents the "Get a Key"
      flow and the 403 failure mode. Lint, 452 tests and the build pass.
    - **Config repair:** none needed. The deploy accepted `maxDuration = 90`.
    - **History:** two earlier keys failed. The first was not a Google API key
      (`400 API_KEY_INVALID`). The second's project was denied the service
      (`403 PERMISSION_DENIED / ACCESS_DENIED`), shown on screen as
      "The analysis service had a problem".
    - **Code follow-up for `/fix`:** a 403 `PERMISSION_DENIED` from the
      PageSpeed service is classified as `upstream` ("Something went wrong on
      Google's side"), but it's a configuration problem and should map to
      `not_configured`. The README Troubleshooting table now covers it.

- [x] **3. Wrap-up**
  - Apply any config-only repair found in step 2, and re-verify only the
    affected items. Then update this spec with the verification record.
  - **Done when:**
    - step 2's record is complete
    - lint, tests and build pass
    - the README Troubleshooting section covers any new failure mode seen in
      step 2

## Files / areas

- New: `.env.example`
- Edited: `README.md`, `.gitignore`
- Possibly edited, only by a step 2 finding: `app/report/page.tsx`
  (`maxDuration`) or `next.config.ts`
- Reused, not changed: `lib/pagespeed/error-copy.ts`, `app/api/health`,
  `lib/seo.ts`

## Data / contracts

- **Environment:** `PAGESPEED_API_KEY`, a server-only string read in
  `lib/pagespeed/client.ts` and trimmed. Missing or empty gives
  `not_configured`. A key Google rejects gives `not_configured` with status
  400 or 403 in the logs.
- **Health:** `GET /api/health` → `200 {"status":"ok"}` with `no-store`. It
  reveals nothing about configuration (feature 4).

## Testing

- Automated:
  - lint, `npm test` (452 tests stay green), build
  - the `git check-ignore` and empty-value checks from step 1
- Live: the step 2 checklist on production. It's the only end-to-end evidence
  of PageSpeed integration and the remote cache. Each report load on a cache
  miss costs one PageSpeed call; about 4 in total.

## Notes for the AI

- Don't ask for, read, print or paste the key value. Diagnose only through
  shape checks (length and prefix) and Google's error reason, as on
  2026-11-27.
- `use cache: remote` relies on the platform's cache handler. Vercel provides
  one, so no `cacheHandlers` config is needed there. If step 2, item 7 shows
  no cache hit, record it rather than adding a handler.
- `maxDuration = 90` needs a plan that allows 90-second functions. Vercel's
  current limits allow it with Fluid compute. If the deploy log or Vercel
  rejects it, lower it to the plan's maximum but keep it at least 60 s, the
  PageSpeed client's timeout, and note F-09.
- Keep README commands identical to `AGENTS.md` and `package.json`.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":11702,"specSha256":"a9d2430792a41dfade7ed04f85fb6ff902e7fbb4ebddb755d805b5c81da09035","branch":"refs/heads/feature/deployment","head":"5af8611a7884e6acba3cd24ade0b5bb89b447dc3","baseRef":"refs/heads/main","baseCommit":"5af8611a7884e6acba3cd24ade0b5bb89b447dc3","sourceTree":"5a1b586d1d8da33527d0f748a27d0390915a934b","landing":"local-merge","absentOptional":[]} -->

## Try it now

1. Open https://webpulse-zeta.vercel.app and enter `example.org`. Expect a full
   mobile report: scores, lab metrics, Core Web Vitals, audits and
   recommendations.
2. Reload the page. It returns almost instantly from the 10-minute cache.
3. Click **Re-run analysis**. "Analyzed … ago" resets to "just now".
