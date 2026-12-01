"use client";

import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { safeReturnPath } from "@/lib/auth/return-url";
import { cn } from "@/lib/utils";

/** Mirrors the Clerk instance's password rule so the hint matches what the server enforces. */
export const PASSWORD_MIN_LENGTH = 15;

type ErrorLike = { longMessage?: string; message: string } | null | undefined;

/** Clerk's readable message for an error, preferring the full sentence over the short label. */
export function errorText(error: ErrorLike): string | null {
  if (!error) return null;
  return error.longMessage || error.message || null;
}

/** The same-site page to land on after signing in, from the untrusted `redirect_url` param. */
export function useReturnPath(): () => string {
  const searchParams = useSearchParams();
  const raw = searchParams.get("redirect_url");
  return useCallback(() => safeReturnPath(raw, window.location.origin), [raw]);
}

/** The `navigate` callback for `finalize()`: Clerk may hand back an absolute URL for Safari's cookie refresh. */
export function useFinalizeNavigate() {
  const router = useRouter();
  const returnPath = useReturnPath();
  return useCallback(
    ({ decorateUrl }: { decorateUrl: (url: string) => string }) => {
      const url = decorateUrl(returnPath());
      if (url.startsWith("http")) window.location.href = url;
      else router.push(url);
    },
    [returnPath, router],
  );
}

/**
 * After a failed submit, moves focus to the first invalid field, or to the form alert when the
 * error isn't tied to a field. `trigger` changes on every failed submit.
 */
export function useFocusFirstError(trigger: number) {
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!trigger) return;
    const target =
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
      formRef.current?.querySelector<HTMLElement>("[data-form-alert]");
    target?.focus();
  }, [trigger]);
  return formRef;
}

/** What every Clerk custom-flow call resolves to. */
export type AuthResult = { error: { longMessage?: string; message: string } | null };

/** Shown when a call throws instead of returning an error (offline, blocked script). */
export const AUTH_UNEXPECTED = "Something went wrong. Check your connection and try again.";

/**
 * Request state shared by the sign-in and sign-up forms: the last Clerk error, a form-level
 * notice, the busy flag, and focus on the first error after each failure.
 * - `attempt` runs one Clerk call, records its error, and resolves to whether it succeeded.
 * - `guarded` wraps a submit: double submits are ignored, an unexpected throw shows
 *   AUTH_UNEXPECTED, and the button stays busy when the work resolves `true` (navigating away).
 * - `clear` resets the error and notice, for example on a step change.
 */
export function useAuthRequest(fetchStatus: "idle" | "fetching") {
  const [lastError, setLastError] = useState<AuthResult["error"]>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [failures, setFailures] = useState(0);
  const formRef = useFocusFirstError(failures);
  const busy = pending || fetchStatus === "fetching";

  function fail(message: string | null, error: AuthResult["error"] = null) {
    setNotice(message);
    setLastError(error);
    setFailures((n) => n + 1);
  }

  function clear() {
    setLastError(null);
    setNotice(null);
  }

  async function attempt(action: () => Promise<AuthResult>): Promise<boolean> {
    clear();
    const { error } = await action();
    if (error) {
      fail(null, error);
      return false;
    }
    return true;
  }

  async function guarded(work: () => Promise<boolean | void>) {
    if (busy) return;
    setPending(true);
    let leaving = false;
    try {
      leaving = (await work()) === true;
    } catch {
      fail(AUTH_UNEXPECTED);
    } finally {
      if (!leaving) setPending(false);
    }
  }

  return { busy, lastError, notice, formRef, fail, clear, attempt, guarded };
}

export function AuthCard({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <Card className="w-full max-w-sm gap-6 px-6 py-8 shadow-lg shadow-foreground/5">
      <div className="space-y-1.5 text-center">
        <h1 className="font-heading text-xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </Card>
  );
}

type FieldProps = ComponentProps<"input"> & { id: string; label: string; error?: string | null; hint?: string; action?: ReactNode };

/** A labelled input with its hint and error linked through `aria-describedby`. */
export function Field({ id, label, error, hint, action, className, ...props }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {action}
      </div>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn("h-10", className)}
        {...props}
      />
      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-sm text-poor">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A form-level error that isn't tied to one field. Focusable so it can receive focus after a failed submit. */
export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      tabIndex={-1}
      data-form-alert
      className="flex items-start gap-2 rounded-lg border border-poor/30 bg-poor-soft px-3 py-2 text-sm text-poor outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

/** Announces progress such as "We sent a code" to screen readers, and shows it on screen. */
export function StatusLine({ message }: { message: string | null }) {
  return (
    <p aria-live="polite" className={cn("text-center text-sm text-muted-foreground", !message && "sr-only")}>
      {message}
    </p>
  );
}

export function SubmitButton({ busy, busyLabel, children }: { busy: boolean; busyLabel: string; children: ReactNode }) {
  return (
    <Button type="submit" size="lg" className="h-10 w-full" disabled={busy}>
      {busy ? (
        <>
          <LoaderCircle className="animate-spin" aria-hidden="true" />
          {busyLabel}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

export function GoogleButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" size="lg" className="h-10 w-full" disabled={disabled} onClick={onClick}>
      <GoogleMark />
      Continue with Google
    </Button>
  );
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
      <span className="h-px flex-1 bg-border" />
      or
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export const CODE_INPUT_PROPS = {
  inputMode: "numeric",
  autoComplete: "one-time-code",
  pattern: "[0-9]*",
  maxLength: 6,
  spellCheck: false,
} as const;

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}
