# Fix: Hide Clerk development mode label

**Type:** Fix
**Status:** verified
**Branch:** fix/hide-clerk-development-mode-label

## The problem

The live site runs on Clerk **development** keys, because Clerk production needs
a domain we own and `webpulse-zeta.vercel.app` can't host its DNS records. So
every Clerk form and the account menu show an orange **"Development mode"**
label with a dotted glow at the bottom. The user asked to remove it
(2026-11-28).

The user also asked about the **"Secured by Clerk"** line above it. That's
Clerk's branding, which Clerk lets you turn off as a feature of its paid plans
(Clerk Dashboard -> Customization -> Branding). Hiding it with CSS would work
around that paid feature, so this fix leaves it in place.

## The fix

- Pass Clerk's documented appearance option to the existing provider in
  `app/layout.tsx`:
  `appearance={{ options: { unsafe_disableDevelopmentModeWarnings: true } }}` (Clerk 7 moved
  the old `layout` key to `options`).
  The option is declared in the installed `@clerk/react` types as `boolean`.
  It removes the development-mode label and glow from every Clerk component
  (sign-in, sign-up, the user button menu). No CSS, no `!important`
  overrides, and no new dependency.
- Keep `signInUrl` and `signUpUrl` on the provider unchanged.
- The option doesn't change auth behavior, keys, sessions or limits. Clerk's
  development usage limits still apply, and the console still logs Clerk's
  development-keys warning for developers.
- When the site moves to Clerk production keys on a custom domain, the label
  disappears anyway. The option is then harmless, and it can be removed later.

Must not break: sign-in, sign-up, the account menu, the `/account` redirect,
static routes staying static, lint, the 523 tests, or the build.

## Build steps

- [x] **1. Disable Clerk's development-mode label**
  - Add the `appearance` prop above to `ClerkProvider` in `app/layout.tsx`.
  - **Done when:**
    - in the dev browser, `/sign-in`, `/sign-up` and the signed-out header
      render with **no** "Development mode" text, while the Clerk forms still
      work
    - "Secured by Clerk" is still shown
    - lint, `npm test` and `npm run build` pass, with the same route table

## Verify

- `npm run lint`, `npm test`, `npm run build`.
- With `npm run dev` running, open http://localhost:3000/sign-in and
  `/sign-up`: the form shows no orange "Development mode" label or glow at the
  bottom.
- After merge and deploy, check the same on https://webpulse-zeta.vercel.app/sign-in.

## Verification record

- 2026-11-28: the first attempt used `appearance.layout`, which `tsc` rejected in
  Clerk 7 (TS2353). The installed types put the option under
  `appearance.options`, so that key is used.
- `tsc --noEmit` and lint are clean; `npm test` gives 523 of 523; the build passes
  with an unchanged route table (`/` and `/history` ○, `/report` ◐, Proxy present).
- Browser (Playwright on the dev server): `/sign-in` and `/sign-up` render the Clerk
  forms with **no** "Development mode" text. "Secured by Clerk" is still shown, and
  the header still shows **Sign in**.

## Files / areas

- Edited: `app/layout.tsx`


<!-- blueprint:completion {"schemaVersion":2,"specBytes":3184,"specSha256":"13f9b86ad9d91b79779bdf567e30d551f2400cfb3ec5c487867f621e760cde50","branch":"refs/heads/fix/hide-clerk-development-mode-label","head":"ebdcb2b50543e7ebb815e69678db8614b6422e32","baseRef":"refs/heads/main","baseCommit":"ebdcb2b50543e7ebb815e69678db8614b6422e32","sourceTree":"b3a90d5de797cc56f9855a9ddf6608d17bac0f53","landing":"local-merge","absentOptional":[]} -->

## Try it now

1. Run `npm run dev` and open http://localhost:3000/sign-in.
2. At the bottom of the form, "Secured by Clerk" is shown, but the orange
   **Development mode** label and dotted glow are gone.
3. Open http://localhost:3000/sign-up and see the same.
4. After merge and deploy, check https://webpulse-zeta.vercel.app/sign-in too.
