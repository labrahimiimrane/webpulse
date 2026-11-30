"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import type { ProjectFormState } from "@/app/projects/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const IDLE: ProjectFormState = { status: "idle" };

type Props = {
  action: (previous: ProjectFormState, formData: FormData) => Promise<ProjectFormState>;
  id: string;
  name: "name" | "url";
  label: string;
  hideLabel?: boolean;
  defaultValue?: string;
  placeholder?: string;
  maxLength?: number;
  inputMode?: "text" | "url";
  submitLabel: ReactNode;
  pendingLabel: string;
  /** Called after a successful submit (the form also resets). */
  onDone?: () => void;
  extra?: ReactNode;
  className?: string;
};

/**
 * One text field plus submit, wired to a server action. Errors sit next to the field
 * (`aria-invalid`, `aria-describedby`) and take focus; a form-level error is an alert.
 * Submitting through onSubmit keeps what the user typed when an error comes back.
 */
export function TextActionForm(props: Props) {
  const [state, action, pending] = useActionState(props.action, IDLE);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const { onDone } = props;

  useEffect(() => {
    if (state.status === "error") (state.field ? inputRef.current : alertRef.current)?.focus();
    if (state.status === "done") {
      formRef.current?.reset();
      onDone?.();
    }
  }, [state, onDone]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }

  const fieldError = state.status === "error" && state.field ? state.message : null;
  const formError = state.status === "error" && !state.field ? state.message : null;
  const errorId = `${props.id}-error`;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className={cn("space-y-2", props.className)}>
      <label htmlFor={props.id} className={cn("text-sm font-medium", props.hideLabel && "sr-only")}>
        {props.label}
      </label>
      <div className="flex flex-wrap items-start gap-2">
        <Input
          ref={inputRef}
          id={props.id}
          name={props.name}
          type="text"
          inputMode={props.inputMode}
          autoComplete={props.name === "url" ? "url" : "off"}
          spellCheck={props.name === "url" ? false : undefined}
          defaultValue={props.defaultValue}
          placeholder={props.placeholder}
          maxLength={props.maxLength}
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? errorId : undefined}
          className="h-9 min-w-0 flex-1 basis-56"
        />
        <Button type="submit" disabled={pending}>
          {pending ? (
            <>
              <LoaderCircle className="animate-spin" aria-hidden="true" />
              {props.pendingLabel}
            </>
          ) : (
            props.submitLabel
          )}
        </Button>
        {props.extra}
      </div>
      {fieldError && (
        <p id={errorId} className="flex items-start gap-1.5 text-sm text-poor">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {fieldError}
        </p>
      )}
      {formError && (
        <p ref={alertRef} role="alert" tabIndex={-1} className="text-sm text-poor outline-none">
          {formError}
        </p>
      )}
    </form>
  );
}
