"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSignIn } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import {
  AuthCard,
  CODE_INPUT_PROPS,
  Field,
  FormAlert,
  GoogleButton,
  OrDivider,
  PASSWORD_MIN_LENGTH,
  StatusLine,
  SubmitButton,
  errorText,
  useFinalizeNavigate,
  useFocusFirstError,
  useReturnPath,
} from "./form-parts";

type Step = "credentials" | "device-code" | "reset-email" | "reset-code" | "reset-password";
type Result = { error: { longMessage?: string; message: string } | null };

const UNSUPPORTED =
  "This sign-in needs a step this form doesn't support yet. Contact support so we can help you sign in.";
const UNEXPECTED = "Something went wrong. Check your connection and try again.";

const TITLES: Record<Step, { title: string; description?: string }> = {
  credentials: { title: "Sign in to WebPulse", description: "Welcome back. Sign in to see your account." },
  "device-code": { title: "Check your email", description: "You're signing in from a new device." },
  "reset-email": { title: "Reset your password", description: "We'll email you a code to reset it." },
  "reset-code": { title: "Check your email", description: "Enter the code to reset your password." },
  "reset-password": { title: "Choose a new password" },
};

export function SignInForm() {
  const { signIn, errors, fetchStatus } = useSignIn();
  const navigate = useFinalizeNavigate();
  const returnPath = useReturnPath();
  const rawReturn = useSearchParams().get("redirect_url");

  const [step, setStep] = useState<Step>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [lastError, setLastError] = useState<Result["error"]>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [failures, setFailures] = useState(0);
  const formRef = useFocusFirstError(failures);

  const busy = pending || fetchStatus === "fetching";

  function fail(message: string | null, error: Result["error"] = null) {
    setNotice(message);
    setLastError(error);
    setFailures((n) => n + 1);
  }

  /** Runs one Clerk call and records its error. Resolves to whether it succeeded. */
  async function attempt(action: () => Promise<Result>): Promise<boolean> {
    setLastError(null);
    setNotice(null);
    const { error } = await action();
    if (error) {
      fail(null, error);
      return false;
    }
    return true;
  }

  /** Wraps a submit so double submits are ignored and the button stays busy while we navigate away. */
  async function guarded(work: () => Promise<boolean | void>) {
    if (busy) return;
    setPending(true);
    let leaving = false;
    try {
      leaving = (await work()) === true;
    } catch {
      fail(UNEXPECTED);
    } finally {
      if (!leaving) setPending(false);
    }
  }

  function goTo(next: Step, message: string | null = null) {
    setStep(next);
    setCode("");
    setLastError(null);
    setNotice(null);
    setStatus(message);
  }

  /** Moves the sign-in forward from whatever status Clerk reports. Resolves true when the page is leaving. */
  async function advance(): Promise<boolean> {
    switch (signIn.status) {
      case "complete":
        return attempt(() => signIn.finalize({ navigate }));
      case "needs_client_trust":
        if (await attempt(() => signIn.mfa.sendEmailCode())) goTo("device-code", `We sent a code to ${email.trim()}.`);
        return false;
      case "needs_new_password":
        goTo("reset-password");
        return false;
      default:
        fail(UNSUPPORTED);
        return false;
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void guarded(async () => {
      switch (step) {
        case "credentials":
          return (await attempt(() => signIn.password({ identifier: email.trim(), password }))) && advance();
        case "device-code":
          return (await attempt(() => signIn.mfa.verifyEmailCode({ code: code.trim() }))) && advance();
        case "reset-email":
          if (!(await attempt(() => signIn.create({ identifier: email.trim() })))) return;
          if (await attempt(() => signIn.resetPasswordEmailCode.sendCode())) {
            goTo("reset-code", `We sent a code to ${email.trim()}.`);
          }
          return;
        case "reset-code":
          return (await attempt(() => signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() }))) && advance();
        case "reset-password":
          return (
            (await attempt(() =>
              signIn.resetPasswordEmailCode.submitPassword({ password: newPassword, signOutOfOtherSessions: true }),
            )) && advance()
          );
      }
    });
  }

  function resendCode() {
    void guarded(async () => {
      const send = step === "device-code" ? () => signIn.mfa.sendEmailCode() : () => signIn.resetPasswordEmailCode.sendCode();
      if (await attempt(send)) setStatus(`We sent a new code to ${email.trim()}.`);
    });
  }

  function continueWithGoogle() {
    void guarded(() =>
      attempt(() =>
        signIn.sso({ strategy: "oauth_google", redirectUrl: returnPath(), redirectCallbackUrl: "/sso-callback" }),
      ),
    );
  }

  // Field errors belong to the last call this form made; older ones are hidden after a step change.
  const fieldError = (name: "identifier" | "password" | "code") => (lastError ? errorText(errors.fields[name]) : null);
  const visibleFields: Record<Step, ("identifier" | "password" | "code")[]> = {
    credentials: ["identifier", "password"],
    "device-code": ["code"],
    "reset-email": ["identifier"],
    "reset-code": ["code"],
    "reset-password": ["password"],
  };
  const shownFieldError = visibleFields[step].some((name) => fieldError(name));
  const alert = notice ?? (lastError && !shownFieldError ? errorText(lastError) : null);
  const signUpHref = rawReturn ? `/sign-up?redirect_url=${encodeURIComponent(rawReturn)}` : "/sign-up";
  const { title, description } = TITLES[step];

  return (
    <AuthCard title={title} description={description}>
      {step === "credentials" ? (
        <>
          <GoogleButton disabled={busy} onClick={continueWithGoogle} />
          <OrDivider />
        </>
      ) : null}

      <form ref={formRef} noValidate onSubmit={onSubmit} className="space-y-4">
        <FormAlert message={alert} />
        <StatusLine message={status} />

        {step === "credentials" || step === "reset-email" ? (
          <Field
            id="email"
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldError("identifier")}
          />
        ) : null}

        {step === "credentials" ? (
          <Field
            id="password"
            label="Password"
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldError("password")}
            action={
              <button
                type="button"
                className="rounded-sm text-sm text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                onClick={() => goTo("reset-email")}
              >
                Forgot password?
              </button>
            }
          />
        ) : null}

        {step === "device-code" || step === "reset-code" ? (
          <Field
            id="code"
            label="Verification code"
            name="code"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            error={fieldError("code")}
            {...CODE_INPUT_PROPS}
          />
        ) : null}

        {step === "reset-password" ? (
          <Field
            id="new-password"
            label="New password"
            type="password"
            name="new-password"
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            error={fieldError("password")}
            hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          />
        ) : null}

        <SubmitButton busy={busy} busyLabel={BUSY_LABELS[step]}>
          {SUBMIT_LABELS[step]}
        </SubmitButton>

        {step === "device-code" || step === "reset-code" ? (
          <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={resendCode}>
            Resend code
          </Button>
        ) : null}
      </form>

      {step === "credentials" ? (
        <p className="text-center text-sm text-muted-foreground">
          No account?{" "}
          <Link href={signUpHref} className="font-medium text-primary hover:underline">
            Sign up
          </Link>
        </p>
      ) : (
        <Button type="button" variant="link" className="mx-auto" disabled={busy} onClick={() => goTo("credentials")}>
          Back to sign in
        </Button>
      )}
    </AuthCard>
  );
}

const SUBMIT_LABELS: Record<Step, string> = {
  credentials: "Sign in",
  "device-code": "Verify and sign in",
  "reset-email": "Send reset code",
  "reset-code": "Verify code",
  "reset-password": "Save and sign in",
};

const BUSY_LABELS: Record<Step, string> = {
  credentials: "Signing in",
  "device-code": "Signing in",
  "reset-email": "Sending code",
  "reset-code": "Checking code",
  "reset-password": "Saving password",
};
