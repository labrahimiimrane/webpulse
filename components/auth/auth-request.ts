// Submit logic shared by the sign-in and sign-up forms, kept free of React so it can be unit
// tested. useAuthRequest (form-parts.tsx) holds the state and calls these.

/** What every Clerk custom-flow call resolves to. */
export type AuthResult = { error: { longMessage?: string; message: string } | null };

/** Shown when a call throws instead of returning an error (offline, blocked script). */
export const AUTH_UNEXPECTED = "Something went wrong. Check your connection and try again.";

type Fail = (message: string | null, error?: AuthResult["error"]) => void;

/**
 * Runs one Clerk call: clears the previous error and notice, records the call's error, and
 * resolves to whether it succeeded. A thrown error propagates to runGuarded.
 */
export async function runAttempt(deps: { clear: () => void; fail: Fail }, action: () => Promise<AuthResult>): Promise<boolean> {
  deps.clear();
  const { error } = await action();
  if (error) {
    deps.fail(null, error);
    return false;
  }
  return true;
}

/**
 * Wraps a submit: a submit while busy is ignored (no double submit), an unexpected throw shows
 * AUTH_UNEXPECTED, and the busy state stays on when the work resolves `true` (navigating away).
 */
export async function runGuarded(
  deps: { isBusy: () => boolean; setPending: (pending: boolean) => void; fail: Fail },
  work: () => Promise<boolean | void>,
): Promise<void> {
  if (deps.isBusy()) return;
  deps.setPending(true);
  let leaving = false;
  try {
    leaving = (await work()) === true;
  } catch {
    deps.fail(AUTH_UNEXPECTED);
  } finally {
    if (!leaving) deps.setPending(false);
  }
}
