# Fix: getPageSpeedReport failure mapping tests

**Type:** Fix
**Status:** verified
**Branch:** fix/getpagespeedreport-failure-mapping-tests
**Fixes:** F-11

## The problem

`getPageSpeedReport` in `lib/pagespeed/cached.ts` turns the cached analysis
into the page's result. There are three cases:

- A success becomes `{ ok: true, data }`.
- A thrown error whose `digest` decodes as a PageSpeed failure becomes
  `{ ok: false, error }`.
- Anything else is **rethrown**: a foreign digest, no digest, or a thrown
  non-object.

The rethrow matters. Next uses its own digests, such as prerender-interrupted
and dynamic-usage, to drive PPR and streaming. Swallowing those as
`ok: false` breaks rendering.

No test pins this contract (finding F-11, P3, from the 2026-11-26 independent
review). F-08 was a defect in exactly this mapping and still passed tests, lint
and build. Today's 403 fix added another `not_configured` path that flows
through here. A regression would still pass `npm test`, for example returning
`ok: false` for unknown errors or reintroducing an `instanceof` check.

## The fix

**Test-only.** Add `lib/pagespeed/cached.test.ts` that unit-tests
`getPageSpeedReport` with the existing tooling:

- `vi.mock("next/cache")`, with `cacheLife` and `cacheTag` as no-op `vi.fn()`.
- `vi.mock("./client")`, with `runPageSpeed` as a `vi.fn()` whose result each
  test sets.
- `server-only` is already stubbed in `vitest.config.mts`. The
  `'use cache: remote'` directive is an inert string under Vitest, so the
  function runs directly.
- To simulate a thrown error crossing the Flight boundary, the inner function
  needs to throw values `runPageSpeed` can't produce. Do it with
  `runPageSpeed.mockRejectedValue(x)`: the rejection propagates out of
  `cachedAnalysis` unchanged, so `getPageSpeedReport` sees exactly `x`.

Cases:

1. **Success:** `runPageSpeed` resolves `{ ok: true, data }`, and the result is
   `{ ok: true, data }` with the same data object.
2. **Every failure kind:** for each `PageSpeedErrorKind` (`invalid_url`,
   `not_configured`, `timeout`, `rate_limited`, `unreachable`, `upstream`,
   `invalid_response`), with and without a `status` (for example 403 for
   `not_configured`), `runPageSpeed` resolves `{ ok: false, error }`. The
   result is `{ ok: false, error }` with the same kind and status. This goes
   through the real `encodeFailureDigest` and `decodeFailureDigest`.
3. **Digest survives a plain Error:** a rejection with
   `Object.assign(new Error("x"), { digest: "PAGESPEED_FAILURE:timeout" })`
   returns `{ ok: false, error: { kind: "timeout" } }`. This proves no
   `instanceof` or message check.
4. **Foreign digest is rethrown:** a rejection with an error whose digest is
   Next-style, for example `"NEXT_PRERENDER_INTERRUPTED"` or
   `"DYNAMIC_SERVER_USAGE"`, makes `getPageSpeedReport` reject with that same
   error.
5. **Plain Error without a digest is rethrown**, as the same instance.
6. **Thrown string is rethrown** (`mockRejectedValue("boom")`).
7. **Cache wiring** (a light check): on a call, `cacheTag` receives
   `reportCacheTag(url, strategy)`.

No production code changes. If a case exposes a real defect, stop and record
it rather than patching `cached.ts` under this fix.

Must not break: the 455 existing tests, lint and build.

## Build steps

- [x] **1. Add `cached.test.ts`**
  - Write the test file with cases 1 to 7 above.
  - **Done when:**
    - `npx vitest run lib/pagespeed/cached.test.ts` passes, covering success,
      every failure kind (with and without a status), digest-on-plain-Error,
      foreign digest rethrown, no digest rethrown, string rethrown, and the
      cache tag
    - a deliberate local mutation is caught by the new tests and then
      reverted: changing the final `throw error` to
      `return { ok: false, error: { kind: "upstream" } }` must make cases 4
      to 6 fail
    - `npm test`, lint and build pass
    - F-11 is marked `fixed` in `blueprint/context/findings.md`, with a
      resolution note

## Verify

- `npx vitest run lib/pagespeed/cached.test.ts`, then `npm test`,
  `npm run lint` and `npm run build`.
- The mutation check from the done-when, reverted afterwards, with
  `git diff lib/pagespeed/cached.ts` empty at the end.
- `/audit` closes F-11 after re-review. Until then it stays `fixed`, which
  doesn't block `/complete` at P3.

## Verification record

- 2026-11-27: `npx vitest run lib/pagespeed/cached.test.ts` gives 22 of 22.
- Full `npm test` gives 477 of 477 across 21 files (455 plus 22). Lint is
  clean and the build passes.
- Mutation check: replacing `throw error` with
  `return { ok: false, error: { kind: "upstream" } }` failed exactly the 5
  rethrow cases (3 foreign digests, a no-digest Error, a thrown string).
  `cached.ts` was restored with `git checkout`, and its diff is empty.
- Foreign-digest cases also include `PAGESPEED_FAILURE:made_up`, a
  PageSpeed-prefixed digest with an unknown kind, which must be rethrown.
- F-11 is marked `fixed` with a resolution note and awaits `/audit` to close.
- No production code changed.

## Files / areas

- New: `lib/pagespeed/cached.test.ts`
- Edited: `blueprint/context/findings.md` (F-11 status)
- Unchanged: `lib/pagespeed/cached.ts`, `client.ts`, `failure-digest.ts`


<!-- blueprint:completion {"schemaVersion":2,"specBytes":5265,"specSha256":"60b318b4904ae53a404f3cfcc2f7d877d80c8c1d36912e948e729cfa939d7cb7","branch":"refs/heads/fix/getpagespeedreport-failure-mapping-tests","head":"4873657b0764173a631ad6f9c5f753c854ca8eeb","baseRef":"refs/heads/main","baseCommit":"4873657b0764173a631ad6f9c5f753c854ca8eeb","sourceTree":"997743a846a5d6369d28abe64797829d546f3962","landing":"local-merge","absentOptional":[]} -->

## Try it now

Skipped: this fix adds tests only and changes no observable behavior.
Run `npx vitest run lib/pagespeed/cached.test.ts` to see the 22 cases pass.
