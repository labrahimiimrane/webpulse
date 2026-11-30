"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { CircleAlert, LoaderCircle, Plus } from "lucide-react";
import { addMonitor, type AddMonitorState } from "@/app/account/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const INITIAL: AddMonitorState = { status: "idle" };
const DEVICE_OPTIONS = [
  { value: "mobile", label: "Mobile" },
  { value: "desktop", label: "Desktop" },
  { value: "both", label: "Both" },
] as const;

/** Adds a monitored website. Errors are tied to their field and receive focus. */
export function AddMonitorForm() {
  const [state, action, pending] = useActionState(addMonitor, INITIAL);
  const formRef = useRef<HTMLFormElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (state.status === "error") {
      if (state.field === "url") urlRef.current?.focus();
      else if (state.field === "device") formRef.current?.querySelector<HTMLInputElement>('input[name="device"]')?.focus();
      else alertRef.current?.focus();
    }
    if (state.status === "added") formRef.current?.reset();
  }, [state]);

  // Submitting through onSubmit (not the form's action prop) keeps what the user typed when an
  // error comes back; React resets forms after a form action. The form resets only on success.
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }

  const urlError = state.status === "error" && state.field === "url" ? state.message : null;
  const deviceError = state.status === "error" && state.field === "device" ? state.message : null;
  const formError = state.status === "error" && !state.field ? state.message : null;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-3">
      <div className="space-y-1.5">
        <label htmlFor="monitor-url" className="text-sm font-medium">
          Website to monitor
        </label>
        <Input
          ref={urlRef}
          id="monitor-url"
          name="url"
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder="https://your-website.com"
          aria-invalid={urlError ? true : undefined}
          aria-describedby={urlError ? "monitor-url-error" : undefined}
          className="h-10"
        />
        {urlError && (
          <p id="monitor-url-error" className="flex items-start gap-1.5 text-sm text-poor">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {urlError}
          </p>
        )}
      </div>

      <fieldset aria-describedby={deviceError ? "monitor-device-error" : undefined}>
        <legend className="mb-1.5 text-sm font-medium">Device</legend>
        <div className="inline-flex gap-0.5 rounded-md border bg-muted p-0.5">
          {DEVICE_OPTIONS.map((option) => (
            <label
              key={option.value}
              className="cursor-pointer rounded-sm px-3 py-1 text-sm font-medium text-muted-foreground transition-colors has-checked:bg-card has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <input type="radio" name="device" value={option.value} defaultChecked={option.value === "both"} className="sr-only" />
              {option.label}
            </label>
          ))}
        </div>
        {deviceError && (
          <p id="monitor-device-error" className="mt-1.5 text-sm text-poor">
            {deviceError}
          </p>
        )}
      </fieldset>

      {formError && (
        <p ref={alertRef} role="alert" tabIndex={-1} className="text-sm text-poor outline-none">
          {formError}
        </p>
      )}
      <p aria-live="polite" className="sr-only">
        {state.status === "added" ? `Now monitoring ${state.url}.` : ""}
      </p>

      <Button type="submit" disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}
        {pending ? "Adding" : "Monitor website"}
      </Button>
    </form>
  );
}
