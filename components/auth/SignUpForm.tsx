"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSignUp } from "@clerk/nextjs";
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

type Step = "details" | "verify";
type FieldName = "emailAddress" | "password" | "code" | "captcha";
type Result = { error: { longMessage?: string; message: string } | null };

const UNSUPPORTED =
  "This sign-up needs a step this form doesn't support yet. Contact support so we can help you create your account.";
const UNEXPECTED = "Something went wrong. Check your connection and try again.";

export function SignUpForm() {
  const { signUp, errors, fetchStatus } = useSignUp();
  const navigate = useFinalizeNavigate();
  const returnPath = useReturnPath();
  const rawReturn = useSearchParams().get("redirect_url");

  const [step, setStep] = useState<Step>("details");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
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

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void guarded(async () => {
      if (step === "details") {
        if (!(await attempt(() => signUp.password({ emailAddress: email.trim(), password })))) return;
        if (await attempt(() => signUp.verifications.sendEmailCode())) {
          setStep("verify");
          setStatus(`We sent a code to ${email.trim()}.`);
        }
        return;
      }
      if (!(await attempt(() => signUp.verifications.verifyEmailCode({ code: code.trim() })))) return;
      if (signUp.status === "complete") return attempt(() => signUp.finalize({ navigate }));
      fail(UNSUPPORTED);
    });
  }

  function resendCode() {
    void guarded(async () => {
      if (await attempt(() => signUp.verifications.sendEmailCode())) {
        setStatus(`We sent a new code to ${email.trim()}.`);
      }
    });
  }

  function continueWithGoogle() {
    void guarded(() =>
      attempt(() =>
        signUp.sso({ strategy: "oauth_google", redirectUrl: returnPath(), redirectCallbackUrl: "/sso-callback" }),
      ),
    );
  }

  function startOver() {
    setStep("details");
    setCode("");
    setLastError(null);
    setNotice(null);
    setStatus(null);
  }

  const fieldError = (name: FieldName) => (lastError ? errorText(errors.fields[name]) : null);
  const visibleFields: FieldName[] = step === "details" ? ["emailAddress", "password"] : ["code"];
  const shownFieldError = visibleFields.some((name) => fieldError(name));
  const alert = notice ?? (lastError && !shownFieldError ? errorText(lastError) : null);
  const signInHref = rawReturn ? `/sign-in?redirect_url=${encodeURIComponent(rawReturn)}` : "/sign-in";

  return (
    <AuthCard
      title={step === "details" ? "Create your WebPulse account" : "Verify your email"}
      description={step === "details" ? "Free, and optional: WebPulse works without an account." : undefined}
    >
      {step === "details" ? (
        <>
          <GoogleButton disabled={busy} onClick={continueWithGoogle} />
          <OrDivider />
        </>
      ) : null}

      <form ref={formRef} noValidate onSubmit={onSubmit} className="space-y-4">
        <FormAlert message={alert} />
        <StatusLine message={status} />

        {step === "details" ? (
          <>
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
              error={fieldError("emailAddress")}
            />
            <Field
              id="password"
              label="Password"
              type="password"
              name="password"
              autoComplete="new-password"
              required
              minLength={PASSWORD_MIN_LENGTH}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldError("password")}
              hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
            />
          </>
        ) : (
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
        )}

        {/* Clerk's bot protection mounts its challenge here in custom sign-up flows. */}
        <div id="clerk-captcha" />

        <SubmitButton busy={busy} busyLabel={step === "details" ? "Creating account" : "Checking code"}>
          {step === "details" ? "Create account" : "Verify and continue"}
        </SubmitButton>

        {step === "verify" ? (
          <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={resendCode}>
            Resend code
          </Button>
        ) : null}
      </form>

      {step === "details" ? (
        <p className="text-center text-sm text-muted-foreground">
          Have an account?{" "}
          <Link href={signInHref} className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      ) : (
        <Button type="button" variant="link" className="mx-auto" disabled={busy} onClick={startOver}>
          Use a different email
        </Button>
      )}
    </AuthCard>
  );
}
