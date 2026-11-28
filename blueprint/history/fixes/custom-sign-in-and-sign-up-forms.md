# Fix: Custom sign-in and sign-up forms

**Type:** Fix
**Status:** verified
**Branch:** fix/custom-sign-in-and-sign-up-forms

## The problem

`/sign-in` and `/sign-up` (feature 26a) render Clerk's prebuilt `<SignIn />`
and `<SignUp />`. These always show a "Secured by Clerk" footer, which can only
be removed on Clerk's paid plans. The user chose to replace them with
**WebPulse's own forms** built on Clerk's custom-flow API (2026-11-28). This
removes the prebuilt branding and matches the site's look.

Decisions made on 2026-11-28:

- **Methods:** email + password, and Google. Email one-time-code **sign-in**
  is turned off in Clerk, so nothing reachable goes unhandled. The email code
  stays for sign-up verification and the new-device check.
- **Forgot password:** included, as a reset with an emailed code and a new
  password.

Clerk development instance settings, checked with `clerk config pull` on
2026-11-28:

- email + password, with a password of at least 15 characters checked against
  breach data (HIBP)
- email-code verification at sign-up
- **device trust on** (the "Check your email" new-device step)
- Google enabled
- second factor off, username and phone off, passkeys off

## The fix

Build the forms with `@clerk/nextjs` 7's custom-flow API (`useSignIn()` and
`useSignUp()`, which return the "Future" resources). There's no new dependency,
and the UI uses the existing shadcn `Card`, `Input`, `Button` and `Label`
styling.

- **`/sign-in`** (client form):
  1. Email + password → `signIn.password({ identifier, password })`.
     - Status `complete` → `signIn.finalize(...)` and navigate to the safe
       return URL.
     - Status **`needs_client_trust`** (new device) → `signIn.mfa.sendEmailCode()`,
       then show a code step → `signIn.mfa.verifyEmailCode({ code })` →
       `finalize`.
     - Any other status (for example `needs_second_factor` if MFA is later
       turned on) → a clear generic message: "This sign-in needs a step this
       form doesn't support yet. Contact support." It never hangs silently.
  2. **Forgot password?** → enter email → `signIn.resetPasswordEmailCode.sendCode()`
     → code → `verifyCode({ code })` → new password (15+ characters, with the
     limit shown) → submit → `finalize`. Confirm the exact method for
     submitting the new password in the installed `signInFuture` types before
     wiring it.
  3. **Continue with Google** → `signIn.sso({ strategy: "oauth_google", ... })`
     with a redirect to **`/sso-callback`**. Confirm the parameter names in the
     installed types.
  4. Links: "No account? Sign up" (keeps the return URL).
- **`/sign-up`** (client form):
  1. Email + password → create the sign-up with password, then
     `signUp.verifications.sendEmailCode()` → code step →
     `verifyEmailCode({ code })` → status `complete` → `finalize`.
  2. **Continue with Google** → `signUp.sso(...)` → `/sso-callback`.
  3. Include the **`<div id="clerk-captcha" />`** mount point that Clerk's
     bot protection needs in custom sign-up flows.
  4. Links: "Have an account? Sign in".
- **`/sso-callback`** (new route): renders Clerk's
  `<AuthenticateWithRedirectCallback />` with a small "Signing you in" line.
  It's `noindex` and added to the `robots.ts` disallow list.
- **Routes:** replace the catch-all `app/sign-in/[[...sign-in]]` and
  `app/sign-up/[[...sign-up]]` with plain `app/sign-in/page.tsx` and
  `app/sign-up/page.tsx`, since custom flows don't need Clerk's sub-paths.
  Keep `noindex` metadata. `signInUrl` and `signUpUrl` on the provider and
  proxy stay `/sign-in` and `/sign-up`.
- **Safe return URL** (security boundary, untrusted input):
  - `redirect_url` comes from the query string, set by `auth.protect()`.
    Accept only **same-origin relative paths**: a path starting with a single
    `/`, or an absolute URL whose origin equals the site's origin, reduced to
    its path, search and hash.
  - Reject `//…`, backslashes, other schemes and other origins, and fall back
    to `/`.
  - Write this as a pure helper with unit tests.
- **Errors and states:**
  - Show Clerk's error messages (the `ClerkError` long message) as **plain
    text**, next to the field when it's field-specific, otherwise in a form
    alert.
  - Labels are tied to inputs. Errors are linked with `aria-describedby`, and
    focus moves to the first errored field.
  - A status line is announced with `aria-live`.
  - Submit buttons are disabled with "Signing in" or "Creating account" while
    a request runs, so double submits are prevented.
  - Code inputs use `autocomplete="one-time-code"` and `inputmode="numeric"`.
    Password inputs use `current-password` or `new-password`.
  - A "Resend code" action re-sends the code.
- **Clerk configuration:** turn off email-code **sign-in** (`auth_email.sign_in_strategies`
  → no `email_code`) in the development instance. Use
  `clerk config patch --dry-run` first, then apply with the user's approval
  during `/implement`. Keep email verification at sign-up.
- **No secrets or ids are logged.** Identity still comes only from Clerk's
  session. `/account` and `proxy.ts` are unchanged.

Must not break:

- the `/account` protection and redirect
- signed-in header state (`AuthControls`)
- anonymous use of every other route
- static routes staying static
- lint, tests and build

## Out of scope

- **The account menu** (`UserButton`) and its "Manage account" modal still
  show Clerk's branding. Replacing them is a separate change.
- Passwordless email-code sign-in, phone, passkeys, MFA screens and other OAuth
  providers.
- Production-instance setup (needs a custom domain).

## Build steps

- [x] **1. Safe return URL helper (pure, tested)**
  - Add `lib/auth/return-url.ts` (`safeReturnPath(raw, siteOrigin)`) and its
    tests.
  - **Done when:**
    - tests cover relative paths kept, same-origin absolute URLs reduced, and
      `//evil.com`, `https://evil.com`, `javascript:`, backslash and empty
      input falling back to `/`
    - `npm test` passes

- [x] **2. Custom sign-in (password, new-device code, reset, Google)**
  - Add the sign-in client form, the `/sign-in` page and `/sso-callback`.
  - **Done when**, in the dev browser, with a throwaway `+clerk_test` user
    (code 424242), deleted afterwards:
    - password sign-in completes, including the new-device code step, and
      returns to `redirect_url`
    - a wrong password shows an inline error
    - the reset flow sets a new password and signs in
    - the Google button starts the redirect to Google (completing it needs a
      real Google account, so that part is a manual check by the user)
    - no "Secured by Clerk" appears on the page

- [x] **3. Custom sign-up**
  - Add the sign-up client form with the captcha mount and the email-code
    verification.
  - **Done when**, in the dev browser:
    - a new `+clerk_test` user can sign up, verify with code 424242, and land
      signed in
    - a duplicate email and a short password show inline errors
    - there's no Clerk branding
    - the test users are deleted afterwards

- [x] **4. Routes, config and docs**
  - Remove the catch-all routes, add `/sso-callback` to `robots.ts`, and apply
    the Clerk config change (dry-run first, with your approval).
  - Update the README if it mentions the prebuilt forms.
  - **Done when:**
    - `/robots.txt` lists `/sso-callback`
    - `clerk config pull` shows no `email_code` in sign-in strategies
    - lint, `npm test` and `npm run build` pass, with the route table
      unchanged except for the renamed routes and `/sso-callback`

## Verify

- `npm run lint`, `npm test` (with the return-URL tests), `npm run build`.
- Browser (dev): the steps 2 and 3 done-whens, plus signed-out `/account` →
  custom sign-in → back to `/account`.
- **Independent review is required** (authentication, a security boundary).
  `/implement` will ask you to approve a checkpoint commit first.
- After deploy: try sign-up and sign-in on https://webpulse-zeta.vercel.app.

## Files / areas

- New:
  - `lib/auth/return-url.ts` and its `.test.ts`
  - `components/auth/SignInForm.tsx`, `components/auth/SignUpForm.tsx`
  - `app/sso-callback/page.tsx`
- Replaced: `app/sign-in/[[...sign-in]]/page.tsx` → `app/sign-in/page.tsx`, and
  the same for sign-up
- Edited: `app/robots.ts`, possibly `README.md`
- Unchanged: `proxy.ts`, `app/account/page.tsx`, `components/layout/AuthControls.tsx`


<!-- blueprint:completion {"schemaVersion":2,"specBytes":8457,"specSha256":"6cf1d5fa88599cf8747b0119ce8220e4c1076ba52eb1c22013ab603a2fc071e8","branch":"refs/heads/fix/custom-sign-in-and-sign-up-forms","head":"2a493fb651a82cf56545cdd2449e3eb96accf950","baseRef":"refs/heads/main","baseCommit":"3ecefa0bdc0a0a48a5c79e91406d8c87c88b43d8","sourceTree":"5c158f2f58bbd63b215fa1ea17dcccf3b7e483d7","landing":"local-merge","absentOptional":[]} -->

## Findings

- None resolved by this fix. The review added F-18 and F-19 (both P3, open); they stay in the live ledger with F-07, F-09, F-10, F-12, F-13 and F-17.

## Independent review

**Status:** passed
**Target commit:** 2a493fb651a82cf56545cdd2449e3eb96accf950
**Base commit:** 3ecefa0bdc0a0a48a5c79e91406d8c87c88b43d8
**Base ref:** main
**Spec hash:** 6cf1d5fa88599cf8747b0119ce8220e4c1076ba52eb1c22013ab603a2fc071e8
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-28T16:44:12Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-28T16:46:29Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Commands

- `git rev-parse HEAD`, `git merge-base main HEAD`, `shasum -a 256 blueprint/context/current-feature.md`, `git status --porcelain --untracked-files=all`: pass (HEAD, merge base and spec hash match the request; only `blueprint/context/review.md` differs, before and after the build)
- `npm run lint`: pass
- `npm test`: pass (24 files, 538 tests)
- `npm run build`: pass (TypeScript clean; `/sign-in`, `/sign-up` and `/sso-callback` static, `/account` and `/report` partial prerender as before)

### Evidence

- Reviewed the full `3ecefa0..2a493fb` delta: `lib/auth/return-url.ts` and its test, `components/auth/form-parts.tsx`, `SignInForm.tsx`, `SignUpForm.tsx`, `app/sign-in/page.tsx`, `app/sign-up/page.tsx`, `app/sso-callback/page.tsx`, `app/robots.ts`, and the spec.
- Callers checked: `proxy.ts` (unchanged, `signInUrl`/`signUpUrl` still `/sign-in` and `/sign-up`), `app/layout.tsx:54-55`, `components/layout/AuthControls.tsx:19`. No reference to the removed catch-all sub-paths remains.
- Return URL boundary: `safeReturnPath` rejects backslashes, control characters, non-http(s) schemes, other origins and bare relative values, and reduces same-origin absolute URLs to path, search and hash. It is applied to both `finalize` navigation and the `sso` `redirectUrl`; the raw value is only forwarded URL-encoded to the sibling form, which re-sanitizes it.
- Clerk API usage matches installed types: `SignInFutureSSOParams` (`redirectUrl`, `redirectCallbackUrl`), `resetPasswordEmailCode.submitPassword` with `signOutOfOtherSessions`, `mfa.sendEmailCode`/`verifyEmailCode`, and `finalize({ navigate })` with `decorateUrl` (`signInFuture.d.ts:196-209,308-313,505-567`).
- Errors render as plain React text (no HTML injection); nothing logs identifiers, codes or secrets. Labels, `aria-describedby`, `aria-invalid`, focus on first error, `aria-live` status, busy labels and one-time-code input attributes are present as the spec requires.
- Performance: no repeated network work or unbounded loops; the forms are small client components behind a Suspense boundary.
- Tests: the pure return-URL helper is covered for all spec cases; UI forms are exempt under the Testing standard and rely on browser evidence.

### Findings

- F-18 [P3] open: duplicated request-state helpers in the two forms
- F-19 [P3] open: ellipsis character in the active spec
- F-17 [P3] re-examined, remains open (its target is now archived)

### Remaining risk

- Live browser behavior (password, new-device code, reset, sign-up verification, captcha mount) and Google OAuth completion were not observed by the reviewer; no dev server was started.
- Clerk's `/sso-callback` handling of OAuth transfer to sign-up, or a sign-up with missing requirements that redirects to `/sign-up#/continue`, was not exercised; the custom sign-up form has no continue step, so such a state would show the start form.
- The Clerk instance setting (email-code sign-in disabled) was not verified; the clerk CLI and network-backed tools were not run.

## Try it now

1. Run `npm run dev` and, signed out, open http://localhost:3000/account. You land on the WebPulse sign-in form with no "Secured by Clerk" footer.
2. Choose **Sign up**, use an email like `you+clerk_test@example.com` and a password of 15 or more characters, and enter the code `424242`.
3. Sign out and sign in again. You return to `/account`.
4. Try **Continue with Google** with a real Google account; completing it was not observed during the build.
5. Delete the test user in the Clerk Dashboard afterwards.
