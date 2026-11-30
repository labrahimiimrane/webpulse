"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const noSubscribe = () => () => {};

/**
 * A read-only absolute link with a Copy button. Falls back to selecting the text when the
 * Clipboard API isn't available or is blocked. `path` is site-relative (for example /shared/...).
 */
export function CopyLinkField({ id, path, label }: { id: string; path: string; label: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "copied" | "select">("idle");
  // The origin is only known in the browser; the server renders the path so the HTML matches.
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
  const url = origin ? new URL(path, origin).toString() : path;

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      inputRef.current?.select();
      setStatus("select");
    }
  }

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="flex flex-wrap gap-2">
        <Input
          ref={inputRef}
          id={id}
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          className="h-9 min-w-0 flex-1 basis-64 font-mono text-xs"
        />
        <Button type="button" variant="outline" onClick={() => void onCopy()}>
          {status === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {status === "copied" ? "Copied" : "Copy link"}
        </Button>
      </div>
      <p aria-live="polite" className="text-xs text-muted-foreground">
        {status === "copied" ? "Link copied." : status === "select" ? "Press Ctrl+C or Cmd+C to copy the selected link." : ""}
      </p>
    </div>
  );
}
