"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert, Globe, LoaderCircle, Monitor, Smartphone, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { buildReportHref, parseWebsiteUrl, type Strategy } from "@/lib/website-url";

const ERROR_ID = "website-url-error";

const DEVICES: { value: Strategy; label: string; icon: LucideIcon }[] = [
  { value: "mobile", label: "Mobile", icon: Smartphone },
  { value: "desktop", label: "Desktop", icon: Monitor },
];

export function AnalyzeForm() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [strategy, setStrategy] = useState<Strategy>("mobile");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    const parsed = parseWebsiteUrl(value);
    if (!parsed.ok) {
      setError(parsed.error);
      inputRef.current?.focus();
      return;
    }
    startTransition(() => router.push(buildReportHref(parsed.url, strategy)));
  }

  return (
    <div className="mx-auto max-w-170">
      <Card id="analyze" className="scroll-mt-24 gap-0 p-2 text-left shadow-lg shadow-foreground/5">
        <form noValidate onSubmit={handleSubmit} className="flex flex-col">
          <div className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="website-url" className="sr-only">
            Website URL
          </label>
          <div
            className={cn(
              "flex flex-1 items-center gap-2 rounded-lg border border-transparent px-3 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              error && "border-poor ring-3 ring-poor-soft has-focus-visible:ring-poor-soft"
            )}
          >
            {error ? (
              <CircleAlert className="size-4 shrink-0 text-poor" aria-hidden="true" />
            ) : (
              <Globe className="size-4 shrink-0 text-faint" aria-hidden="true" />
            )}
            <Input
              ref={inputRef}
              id="website-url"
              name="url"
              type="text"
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
              placeholder="https://your-website.com"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (error) setError(null);
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? ERROR_ID : undefined}
              className="h-11 border-0 bg-transparent px-0 text-base shadow-none focus-visible:ring-0 aria-invalid:ring-0 md:text-base dark:bg-transparent"
            />
          </div>
          <Button type="submit" size="lg" className="h-11 px-6" disabled={isPending}>
            {isPending ? (
              <>
                <LoaderCircle className="animate-spin" aria-hidden="true" />
                Opening report…
              </>
            ) : (
              <>
                Analyze website
                <ArrowRight aria-hidden="true" />
              </>
            )}
          </Button>
          </div>
          <div className="mt-2 flex items-center border-t px-1 pt-2">
            <fieldset disabled={isPending} className="inline-flex gap-0.5 rounded-md border bg-muted p-0.5">
              <legend className="sr-only">Device</legend>
              {DEVICES.map(({ value: device, label, icon: Icon }) => (
                <label
                  key={device}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1 text-sm font-medium text-muted-foreground transition-colors has-checked:bg-card has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-disabled:cursor-not-allowed has-disabled:opacity-60"
                >
                  <input
                    type="radio"
                    name="strategy"
                    value={device}
                    checked={strategy === device}
                    onChange={() => setStrategy(device)}
                    className="sr-only"
                  />
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </label>
              ))}
            </fieldset>
          </div>
        </form>
      </Card>
      <p
        id={ERROR_ID}
        role="alert"
        className={cn("mt-2 flex items-center gap-1.5 px-2 text-left text-sm text-poor", !error && "sr-only")}
      >
        {error}
      </p>
    </div>
  );
}
