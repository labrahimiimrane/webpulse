"use client";

import { useCallback, useEffect, useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { LoaderCircle, Monitor, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import { deviceOptions, type DeviceOption, type Strategy } from "@/lib/website-url";

const ICON = { mobile: Smartphone, desktop: Monitor } as const;

const PILL =
  "inline-flex items-center gap-1.5 rounded-sm px-3 py-1 text-sm font-medium whitespace-nowrap transition-colors";

function DeviceLabelContent({ option }: { option: DeviceOption }) {
  const Icon = ICON[option.strategy];
  return (
    <>
      <Icon className="size-4" aria-hidden="true" />
      {option.label}
    </>
  );
}

/** Rendered inside the Link, where useLinkStatus works; reports pending upward for the live region. */
function PendingAwareContent({ option, onPendingChange }: { option: DeviceOption; onPendingChange: (pending: boolean) => void }) {
  const { pending } = useLinkStatus();
  useEffect(() => onPendingChange(pending), [pending, onPendingChange]);
  return pending ? (
    <>
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      Analyzing…
    </>
  ) : (
    <DeviceLabelContent option={option} />
  );
}

/**
 * Switches the open report between Mobile and Desktop. The current device is plain text,
 * so it can't re-run its own analysis. prefetch={false} is required: every /report request
 * runs a real PageSpeed analysis.
 */
export function DeviceSwitch({ url, strategy }: { url: string; strategy: Strategy }) {
  const [pending, setPending] = useState(false);
  const options = deviceOptions(url, strategy);
  const target = options.find((option) => !option.current);
  const onPendingChange = useCallback((value: boolean) => setPending(value), []);

  return (
    <div className="flex flex-col items-start gap-1">
      <div role="group" aria-label="Device" className="inline-flex gap-0.5 rounded-md border bg-muted p-0.5">
        {options.map((option) =>
          option.current ? (
            <span key={option.strategy} aria-current="page" className={cn(PILL, "bg-card text-foreground shadow-sm")}>
              <DeviceLabelContent option={option} />
            </span>
          ) : (
            <Link
              key={option.strategy}
              href={option.href}
              prefetch={false}
              className={cn(
                PILL,
                "text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              )}
            >
              <PendingAwareContent option={option} onPendingChange={onPendingChange} />
            </Link>
          ),
        )}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {pending && target ? `Loading the ${target.label.toLowerCase()} report…` : ""}
      </p>
    </div>
  );
}
