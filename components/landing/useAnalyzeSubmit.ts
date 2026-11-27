"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { buildReportHref, parseWebsiteUrl, type Strategy } from "@/lib/website-url";

/** Validate-then-navigate behavior shared by the landing form and the report header's compact form. */
export function useAnalyzeSubmit(strategy: Strategy) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onChange(next: string) {
    setValue(next);
    if (error) setError(null);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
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

  return { inputRef, value, error, isPending, onChange, onSubmit };
}
