"use client";

import { useId } from "react";
import { CircleAlert, Globe, LoaderCircle } from "lucide-react";
import { useAnalyzeSubmit } from "@/components/landing/useAnalyzeSubmit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Strategy } from "@/lib/website-url";

/** Compact "analyze another website" form; it keeps the current report's device. */
export function AnalyzeAnotherForm({ strategy }: { strategy: Strategy }) {
  const { inputRef, value, error, isPending, onChange, onSubmit } = useAnalyzeSubmit(strategy);
  const inputId = useId();
  const errorId = useId();

  return (
    <div className="w-full sm:w-auto">
      <form noValidate onSubmit={onSubmit} className="flex gap-2">
        <label htmlFor={inputId} className="sr-only">
          Website URL
        </label>
        <div
          className={cn(
            "flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border bg-card px-2.5 has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50 sm:w-64 sm:flex-none",
            error && "border-poor ring-3 ring-poor-soft has-focus-visible:border-poor has-focus-visible:ring-poor-soft"
          )}
        >
          {error ? (
            <CircleAlert className="size-4 shrink-0 text-poor" aria-hidden="true" />
          ) : (
            <Globe className="size-4 shrink-0 text-faint" aria-hidden="true" />
          )}
          <Input
            ref={inputRef}
            id={inputId}
            name="url"
            type="text"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            placeholder="Analyze another website…"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={isPending}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="h-8 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 aria-invalid:ring-0 dark:bg-transparent"
          />
        </div>
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending ? (
            <>
              <LoaderCircle className="animate-spin" aria-hidden="true" />
              Opening…
            </>
          ) : (
            "Analyze"
          )}
        </Button>
      </form>
      <p id={errorId} role="alert" className={cn("mt-1.5 px-1 text-sm text-poor sm:max-w-80", !error && "sr-only")}>
        {error}
      </p>
    </div>
  );
}
