# Feature: Website URL Input

**From build-plan:** feature 2
**Build attempt:** 1
**Branch:** feature/website-url-input
**Status:** verified

## Goal

Make the hero analyze card work. Users type a website address, WebPulse
validates and normalizes it, and a valid submission navigates to
`/report?url=<normalized>`. Invalid input gets a clear, accessible inline error.
The report page is a minimal placeholder until features 4-9 fill it in.

## Design reference

- Default state: [prototypes/landing.html](../../prototypes/landing.html) (hero analyze card)
- Invalid state: [prototypes/error.html](../../prototypes/error.html) (State 1: red
  border, soft red ring, alert icon, message under the card)
- Tokens are already in `app/globals.css` (`poor`, `poor-soft`, `ring`, …). Do
  not re-port.

## In scope

- **URL rules (pure logic, Zod):** trim, add a scheme when missing, accept only
  http/https, accept only public domain names, drop the `#fragment`, and return a
  canonical string. Rules and messages are listed under Data / contracts.
- **Report link builder:** `/report?url=<encoded normalized URL>`.
- **Analyze form (client component)** replacing the presentational card in
  `Hero`:
  - submits on button click or Enter
  - an invalid value shows the inline error, sets `aria-invalid`, links the
    message through `aria-describedby`, announces it (`role="alert"`), and moves
    focus back to the input
  - the error clears as soon as the user edits the value
  - a valid value navigates to the report link; the button is disabled and
    reads "Opening report…" while navigation is pending, so repeat clicks do
    nothing
- **`/report` placeholder page:**
  - re-validates the `url` search param with the same rules (search params are
    untrusted)
  - valid: shows "Report for" plus the normalized URL as plain text, a note that
    the analysis is coming in a later update, and a link back to `/`
  - missing or invalid: shows "This report link doesn't contain a valid website
    address" and a link back to `/`
- Unit tests for the URL rules and link builder.

## Out of scope

- Calling PageSpeed Insights, loading and error states for analysis (features 4
  and 5).
- Mobile/Desktop selector and a `strategy` param (features 5 and 14). The link
  builder takes only the URL for now.
- Real report content (feature 9) and session persistence (feature 15).
- Reachability checks such as DNS lookup or HEAD requests. PSI reports
  unreachable sites in feature 5.
- Page metadata for `/report` (feature 19).

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- **Prerequisite:** the user chose to run `/tests` first. `/implement` must not
  start until `AGENTS.md` declares a `test` command. If it is still missing,
  stop and point to `/tests`.

## Build steps

- [x] **1. URL rules module with unit tests**
  - `lib/website-url.ts` exports `websiteUrlSchema` (Zod), `parseWebsiteUrl`
    (input string → result) and `buildReportHref` (normalized URL → path).
  - `lib/website-url.test.ts` covers every row in both tables under Data /
    contracts, plus the link builder.
  - **Done when:** the project's test command passes with these tests, and lint
    passes.

- [x] **2. `/report` placeholder route**
  - `app/report/page.tsx` (server component) reads `searchParams`, takes the
    first `url` value when it repeats, and runs `parseWebsiteUrl`.
  - Reuse `SiteHeader` and `SiteFooter` from `components/landing/`.
  - Render the URL only as React text, never as an `href` or HTML.
  - `cacheComponents: true` is on in `next.config.ts`. Reading `searchParams` is
    runtime data, so wrap the part that reads it in `<Suspense>` with a simple
    fallback, following `node_modules/next/dist/docs/01-app/` (caching and
    `page.md`).
  - **Done when:** `npm run build` passes. With the dev server:
    - `/report?url=https%3A%2F%2Fexample.com%2F` shows "Report for
      https://example.com/"
    - `/report` and `/report?url=localhost` show the invalid-link message
    - `/report?url=%3Cscript%3E` renders the text harmlessly

- [x] **3. Analyze form wired into the hero**
  - `components/landing/AnalyzeForm.tsx` (`'use client'`): `<form noValidate>`, a
    visually hidden `<label for="website-url">Website URL</label>`, the existing
    globe-icon input styling, and the "Analyze website" button. Keep
    `id="analyze"` on the card so the CTA anchor still works.
  - On submit, run `parseWebsiteUrl`.
    - Error: set the message, apply the invalid styling from the error mockup
      (`border-poor`, `ring-poor-soft`, alert icon) and focus the input.
    - Success: `router.push(buildReportHref(url))` inside `startTransition`,
      with the button disabled while `isPending`.
  - `Hero.tsx` renders `<AnalyzeForm />` in place of the presentational card.
    Hero itself stays a server component.
  - **Done when:** lint, tests and build pass. With the dev server:
    - submitting `example.com` lands on `/report?url=https%3A%2F%2Fexample.com%2F`
    - submitting empty input or `ftp://x.com` shows the matching message,
      focuses the input, and a screen reader announces it
    - typing clears the error
    - Enter submits
    - a double-click navigates once

## Files / areas

- `lib/website-url.ts`, `lib/website-url.test.ts` (new)
- `components/landing/AnalyzeForm.tsx` (new)
- `components/landing/Hero.tsx`: swap the card for `AnalyzeForm`, drop the
  now-unused imports
- `app/report/page.tsx` (new)
- Reused: `components/ui/{input,button,card}.tsx`, `SiteHeader`, `SiteFooter`,
  `zod` (installed, v4)

## Data / contracts

### `parseWebsiteUrl(input: string)`

Returns `{ ok: true, url: string } | { ok: false, error: string }`. It is built
on `websiteUrlSchema.safeParse` and returns the first issue message. Steps run
in order:

| # | Rule | Result / message |
|---|---|---|
| 1 | Trim whitespace; empty | "Enter a website address." |
| 2 | No `scheme://` prefix (case-insensitive) | Prepend `https://` |
| 3 | `new URL()` throws | "Enter a valid website address, like example.com." |
| 4 | Protocol not `http:`/`https:` | "Only http:// and https:// addresses can be analyzed." |
| 5 | Username or password present | "Remove the username and password from the address." |
| 6 | Hostname is `localhost` or ends in `.localhost`, is an IPv4 or IPv6 literal, or has no dot | "Enter a public website address, like example.com." |
| 7 | Valid | Clear `hash`, return `url.href` |

Normalization comes from the WHATWG `URL` parser: lowercase host, default port
removed, IDN converted to punycode, `/` path when empty. Path and query are kept
as typed.

Example outcomes the tests must cover:

| Input | Outcome |
|---|---|
| `"  example.com "` | `https://example.com/` |
| `"HTTP://Example.COM/Path?q=1#top"` | `http://example.com/Path?q=1` |
| `"https://www.example.com:443"` | `https://www.example.com/` |
| `"bücher.de"` | `https://xn--bcher-kva.de/` |
| `""`, `"   "` | rule 1 |
| `"ftp://example.com"` | rule 4 |
| `"javascript:alert(1)"`, `"http://"` | rule 3 (no `//`, so it becomes `https://javascript:alert(1)`, which fails to parse) |
| `"https://user:pass@example.com"` | rule 5 |
| `"localhost:3000"`, `"192.168.0.1"`, `"[::1]"`, `"intranet"` | rule 6 |

### `buildReportHref(url: string)`

Returns `/report?` plus `new URLSearchParams({ url })`, for example
`/report?url=https%3A%2F%2Fexample.com%2F`. This is the report URL contract.
Feature 5 may append `strategy`; features 9 and 15 read `url` from here.

## Testing

- Unit tests (Vitest, set up by `/tests`) live next to the source in
  `lib/website-url.test.ts` and cover both tables above. Run them with the test
  command `/tests` declares in `AGENTS.md`.
- UI and route behavior: lint plus build, and dev-server checks of the step 2
  and step 3 done-whens (keyboard and screen reader announcement included). No
  browser harness is declared, so no automated browser tests.

## Notes for the AI

- Next.js 16 with `cacheComponents`. `searchParams` is a Promise. Check the
  local docs in `node_modules/next/dist/docs/` before writing `app/report/page.tsx`.
- Rule 2 detection: `/^[a-z][a-z0-9+.-]*:\/\//i`. Inputs like `example.com:8080`
  have no `//`, so they get the `https://` prefix and parse as host plus port.
- If a test row's real parser outcome differs from the table (for example,
  `[::1]` or `http://`), stop and report it rather than bending the rule to fit.
- IPv4 check: a hostname of four dot-separated decimal groups. IPv6:
  `URL.hostname` starts with `[`. Keep the checks inline in `lib/website-url.ts`;
  no new dependency.
- Use the same `parseWebsiteUrl` on the client (form) and the server (report
  page). The server never trusts the query string.
- Render user-controlled URLs as text only. Don't link to the analyzed site yet.
- This is the first `'use client'` file. Keep it to the form; the rest of the
  page stays server-rendered.

## Open questions

- None blocking. The plans still list the results route as a TODO. You chose
  `/report?url=…`; record that in `project-plan.md` §7 and re-run `/overview`
  when convenient, so the overview's open question closes.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":9291,"specSha256":"38d60c848c71f0cb1f0f0f42dadf310e7b131972e349970d0e7c700bb31e42f5","branch":"refs/heads/feature/website-url-input","head":"0be92b1b81d259b6e3b6abd3997365712f9b389c","baseRef":"refs/heads/main","baseCommit":"0be92b1b81d259b6e3b6abd3997365712f9b389c","sourceTree":"b3de60126a27333de51aaf6bfcf25bfac9895be2","landing":"local-merge","absentOptional":[]} -->

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000, type `example.com` in the hero input and press Enter. Then go back, type `localhost:3000` and click **Analyze website**.

Expected:

The first submission lands on `/report?url=https%3A%2F%2Fexample.com%2F`, showing "Report for https://example.com/". The second stays on `/`. The input gets a red border and alert icon, "Enter a public website address, like example.com." appears below it, and the cursor is back in the input. The message disappears as soon as you type.

This proves:

The hero input validates and normalizes the address, and a valid one goes to the report page at the agreed `/report?url=…` format.
