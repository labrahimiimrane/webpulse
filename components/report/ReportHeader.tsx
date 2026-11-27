import Link from "next/link";
import { ArrowLeft, CalendarDays, CornerDownRight, Gauge, Monitor, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatAnalysisDate } from "@/lib/report/format";
import type { Strategy } from "@/lib/website-url";
import { AnalysisAge } from "./AnalysisAge";
import { DeviceSwitch } from "./DeviceSwitch";
import { RerunButton } from "./RerunButton";

const DEVICE_LABEL: Record<Strategy, string> = { mobile: "Mobile", desktop: "Desktop" };

export function DeviceLabel({ strategy }: { strategy: Strategy }) {
  const Icon = strategy === "desktop" ? Monitor : Smartphone;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="size-3.5" aria-hidden="true" />
      {DEVICE_LABEL[strategy]}
    </span>
  );
}

export function BackHome() {
  return (
    <Button asChild variant="outline" size="lg">
      <Link href="/">
        <ArrowLeft aria-hidden="true" />
        Analyze another website
      </Link>
    </Button>
  );
}

type ReportHeaderProps = {
  finalUrl: string;
  requestedUrl: string;
  fetchTime: string;
  lighthouseVersion: string;
  strategy: Strategy;
};

/** The report's only h1. All PSI strings render as text. */
export function ReportHeader({ finalUrl, requestedUrl, fetchTime, lighthouseVersion, strategy }: ReportHeaderProps) {
  const date = formatAnalysisDate(fetchTime);
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="font-mono text-xs text-muted-foreground">Audit report</p>
        <h1 className="mt-1 font-mono text-xl font-semibold tracking-tight break-all sm:text-2xl">{finalUrl}</h1>
        {finalUrl !== requestedUrl && (
          <p className="mt-1 flex items-center gap-1.5 font-mono text-xs break-all text-muted-foreground">
            <CornerDownRight className="size-3.5 shrink-0" aria-hidden="true" />
            Redirected from {requestedUrl}
          </p>
        )}
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <li className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {date ? <time dateTime={fetchTime}>{date}</time> : "Date unavailable"}
            <AnalysisAge fetchTime={fetchTime} />
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Gauge className="size-3.5" aria-hidden="true" />
            Lighthouse {lighthouseVersion}
          </li>
        </ul>
        <div className="mt-3">
          <RerunButton url={requestedUrl} strategy={strategy} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <DeviceSwitch url={requestedUrl} strategy={strategy} />
        <BackHome />
      </div>
    </header>
  );
}
