# Fix: PageSpeed 403 shows analysis unavailable

**Type:** Fix
**Status:** verified
**Branch:** fix/pagespeed-403-shows-analysis-unavailable

## The problem

When Google refuses the PageSpeed request with **HTTP 403**, the report page
shows "The analysis service had a problem — Something went wrong on Google's
side. Try again in a moment." That's wrong: a 403 means the API key or its
Google Cloud project isn't allowed to use PageSpeed. It's a setup problem, and
retrying never helps.

It happened in production on 2026-11-27 during feature 20. Google answered
`403` with `status: "PERMISSION_DENIED"`, ErrorInfo reason `ACCESS_DENIED`, and
the message "Permission denied on the service." The app showed the `upstream`
card, and the log read `[pagespeed] { kind: 'upstream', status: 403 }`.

Root cause: `classifyHttpError` in `lib/pagespeed/client.ts` maps 400 or 403 to
`not_configured` only when the error text matches `API_KEY_INVALID` or
`API key`. Other 403 reasons fall through to `upstream`, for example
`ACCESS_DENIED`, `SERVICE_DISABLED`, `API_KEY_SERVICE_BLOCKED`, and
referrer- or IP-blocked keys. `client.test.ts` pins this behavior: a bare 403
("The caller does not have permission") is expected to be `upstream`.

## The fix

In `classifyHttpError`, classify **every HTTP 403** from PageSpeed as
`not_configured`. PSI returns 403 only when the caller (key, project, API
enablement, restrictions or billing) isn't authorized, and those are all
configuration problems.

- Order of checks:
  1. 429 → `rate_limited` (unchanged).
  2. A "Lighthouse returned error" message → `unreachable`, checked before the
     403 rule. A site that fails to load is reported as unreachable even if its
     own status code appears in the message.
  3. 403 → `not_configured`.
  4. 400 with an API key message → `not_configured` (unchanged).
  5. Anything else → `upstream` (unchanged).
- The log line keeps its shape, with no key and no body:
  `[pagespeed] { kind: 'not_configured', status: 403 }`.
- The user sees the existing `not_configured` copy: "Analysis is temporarily
  unavailable". The copy, the `retryable: false` flag and the error UI don't
  change.
- **README** Troubleshooting: remove the interim row "The analysis service had
  a problem, and it appears instantly every time". Fold its causes and fixes
  into the "Analysis is temporarily unavailable" row: enable the PageSpeed
  Insights API in the key's project, check the API restrictions, or create a
  key with "Get a Key". Keep the log hint `status: 400`/`403`.

Must not break:

- the 429, Lighthouse-error (`unreachable`), 400-API-key, 5xx and non-JSON
  classifications, and their existing tests
- failures still never cached, and the log never containing the key, headers
  or body

Out of scope: F-11 (tests for `getPageSpeedReport` in `cached.ts`) is a
separate mapping layer and stays open.

## Build steps

- [x] **1. Classify 403 as not_configured**
  - Update `classifyHttpError` as above. In `client.test.ts`:
    - change the bare-403 case from `upstream` to `not_configured`
    - add a case for Google's real body: `PERMISSION_DENIED`, `ACCESS_DENIED`,
      "Permission denied on the service." → `not_configured` with status 403
    - add a case: a 403 whose message contains "Lighthouse returned error" →
      `unreachable`
    - keep a 5xx case as `upstream`
  - Update the README Troubleshooting table as above.
  - **Done when:**
    - `runPageSpeed` returns `{ kind: "not_configured", status: 403 }` for
      both 403 bodies, and `unreachable` for the Lighthouse 403
    - all other existing classification tests still pass
    - the README has no "had a problem … instantly" row, and the "temporarily
      unavailable" row covers the 403 causes
    - lint, `npm test` and `npm run build` pass

## Verify

- Automated: `npm run lint`, `npm test` (focused: `lib/pagespeed/client.test.ts`),
  `npm run build`.
- Manual, optional: put a deliberately bad but correctly shaped key (any
  `AIza…` string of 39 characters) in `.env.local`, run `npm run dev`, and open
  `http://localhost:3000/report?url=example.com`.
  - A key Google rejects with 400 shows "Analysis is temporarily unavailable",
    as before.
  - A real 403 needs a key from a project without PageSpeed enabled. It now
    shows the same card instead of "The analysis service had a problem", and
    the terminal logs `[pagespeed] { kind: 'not_configured', status: 403 }`.
  - Restore the working key afterwards.

## Verification record

- 2026-11-27: focused `npx vitest run lib/pagespeed/client.test.ts` gives
  29 of 29. Full `npm test` gives 455 of 455 (452 plus 3 new cases). Lint is
  clean and the build passes.
- New or changed cases:
  - bare 403 → `not_configured`
  - Google's real `PERMISSION_DENIED / ACCESS_DENIED` body → `not_configured`
  - 403 with "Lighthouse returned error" → `unreachable`
  - 400 without an API key message → `upstream` (replaces the old 403
    upstream case, so the fall-through stays pinned)
- Unchanged cases still pass: 400/403 API key → `not_configured`, 429,
  Lighthouse 400/500, 5xx and non-JSON.
- README: the interim "had a problem … instantly" row is removed, and the
  "temporarily unavailable" row now covers the 400 and 403 causes plus
  "Get a Key".
- A manual dev check with a 403 key was not run. It needs a key from a
  project without PageSpeed enabled.

## Files / areas

- Edited: `lib/pagespeed/client.ts`, `lib/pagespeed/client.test.ts`, `README.md`
- Unchanged: `lib/pagespeed/error-copy.ts`, the error UI, `lib/pagespeed/cached.ts`


<!-- blueprint:completion {"schemaVersion":2,"specBytes":5587,"specSha256":"8d577f1a6e5bb0d41f8e4168ba1a68e5fe5595e1ca8b9137ed34ee11eb63b34e","branch":"refs/heads/fix/pagespeed-403-shows-analysis-unavailable","head":"b7b6b147572f1ff363fad8e5797adae39bbae850","baseRef":"refs/heads/main","baseCommit":"b7b6b147572f1ff363fad8e5797adae39bbae850","sourceTree":"75259d32106a1258a0b0e87b29f59eee20671d67","landing":"local-merge","absentOptional":[]} -->

## Try it now

1. In `.env.local`, temporarily set a broken key:
   `PAGESPEED_API_KEY=AIzaInvalidKeyForTestingOnly0000000000`.
2. Run `npm run dev` and open http://localhost:3000/report?url=example.com.
3. Expect **"Analysis is temporarily unavailable"**, and the terminal logs
   `[pagespeed] { kind: 'not_configured', status: 400 }`. A real 403 (a key
   from a project with PageSpeed disabled) shows the same card with
   `status: 403`.
4. Restore the working key afterwards.
