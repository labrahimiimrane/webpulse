import type { ReactNode } from "react";
import { DatabaseZap, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";

export function HistoryMessage({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <Card className="flex-row items-start gap-3 border border-dashed border-border bg-na-soft p-5 ring-0">
      <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div>
        <p className="font-medium">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{children}</p>
      </div>
    </Card>
  );
}

export function HistoryUnavailable() {
  return (
    <HistoryMessage icon={DatabaseZap} title="History isn't available in this browser">
      Saving needs browser storage, which is turned off or blocked here (for example in some private windows).
      Reports still work; they just are not saved.
    </HistoryMessage>
  );
}
