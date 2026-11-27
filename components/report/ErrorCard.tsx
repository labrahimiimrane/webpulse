import type { ReactNode } from "react";
import { CircleAlert, Clock, Globe, Hourglass, PlugZap, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { PageSpeedErrorKind } from "@/lib/pagespeed/client";
import { cn } from "@/lib/utils";

export type ErrorCardKind = PageSpeedErrorKind | "unexpected";

type Tone = "poor" | "ni";

const KIND_ICON: Record<ErrorCardKind, { icon: LucideIcon; tone: Tone }> = {
  timeout: { icon: Clock, tone: "poor" },
  rate_limited: { icon: Hourglass, tone: "ni" },
  unreachable: { icon: Globe, tone: "poor" },
  not_configured: { icon: PlugZap, tone: "ni" },
  upstream: { icon: CircleAlert, tone: "poor" },
  invalid_response: { icon: CircleAlert, tone: "poor" },
  invalid_url: { icon: CircleAlert, tone: "poor" },
  unexpected: { icon: CircleAlert, tone: "poor" },
};

const TONE_CLASS: Record<Tone, string> = {
  poor: "bg-poor-soft text-poor",
  ni: "bg-ni-soft text-ni",
};

/**
 * The report's failure card, shared by known PSI failures and the unexpected-error boundary.
 * Client-safe (no server-only imports). All copy renders as text; `children` holds context and actions.
 */
export function ErrorCard({
  kind,
  title,
  body,
  hints,
  children,
}: {
  kind: ErrorCardKind;
  title: string;
  body: string;
  hints?: readonly string[];
  children?: ReactNode;
}) {
  const { icon: Icon, tone } = KIND_ICON[kind];
  return (
    <Card role="alert" className="gap-0 p-6">
      <div className="flex items-start gap-4">
        <div className={cn("grid size-10 shrink-0 place-items-center rounded-lg", TONE_CLASS[tone])}>
          <Icon className="size-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="mb-1 text-lg font-semibold">{title}</h1>
          <p className="mb-3 text-sm text-muted-foreground">{body}</p>
          {hints && hints.length > 0 && (
            <ul className="mb-4 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {hints.map((hint) => (
                <li key={hint}>{hint}</li>
              ))}
            </ul>
          )}
          {children}
        </div>
      </div>
    </Card>
  );
}
