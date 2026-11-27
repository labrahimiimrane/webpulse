import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ElapsedTime } from "./ElapsedTime";

// Suspense fallback for /report. It's part of the static shell, so it can't read
// searchParams; the URL and device appear when the result streams in.
// PSI sends no progress events, so the bar is a time-based estimate: it fills fast,
// then slows and holds at 90% so it never claims completion. Hidden under reduced motion.
// Only the progress card is announced; the skeleton below is decorative and mirrors
// the report's grids so the page doesn't jump when the result arrives.
export function AnalysisLoading() {
  return (
    <div>
      <Card role="status" className="mb-8 gap-4 p-6 ring-primary/40">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-lg font-semibold">
              <span
                className="size-4 animate-spin rounded-full border-2 border-accent border-t-primary"
                aria-hidden="true"
              />
              Analyzing your website
            </p>
            <p className="mt-1 text-sm text-muted-foreground">This usually takes under a minute.</p>
          </div>
          <ElapsedTime />
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-track motion-reduce:hidden" aria-hidden="true">
          <div className="h-full origin-left animate-[analysis-fill_60s_ease-out_forwards] rounded-full bg-primary" />
        </div>
      </Card>

      <div aria-hidden="true">
        {/* Report header */}
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div className="grid gap-2.5">
            <Bone className="h-3 w-24" />
            <Bone className="h-6 w-72 max-w-full" />
            <Bone className="h-3.5 w-90 max-w-full" />
          </div>
          <Bone className="h-9 w-48" />
        </div>

        {/* Summary banner */}
        <Bone className="mb-5 h-14 rounded-xl" />

        {/* Score cards */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="items-center gap-3 p-4 sm:p-6">
              <Bone className="size-20 rounded-full sm:size-28" />
              <Bone className="h-3.5 w-24" />
              <Bone className="h-5 w-18 rounded-full" />
            </Card>
          ))}
        </div>

        {/* Lab metrics */}
        <p className="mt-8 mb-4 text-lg font-semibold tracking-tight text-muted-foreground">Performance metrics</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Card key={i} className="gap-2 p-4 last:col-span-2 md:last:col-span-1">
              <Bone className="h-2.5 w-10" />
              <Bone className="h-6.5 w-18" />
              <Bone className="h-1 w-full" />
            </Card>
          ))}
        </div>

        {/* Audit results */}
        <p className="mt-8 mb-4 text-lg font-semibold tracking-tight text-muted-foreground">Audit results</p>
        <Card className="gap-0 p-0">
          {["w-[46%]", "w-[62%]", "w-[38%]", "w-[54%]"].map((width, i) => (
            <div key={i} className="flex items-center gap-4 border-b px-4 py-3.5 last:border-b-0">
              <Bone className="size-3.5 shrink-0 rounded-full" />
              <Bone className={cn("h-3.5", width)} />
              <Bone className="ml-auto h-3.5 w-16" />
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

function Bone({ className }: { className?: string }) {
  return <Skeleton className={cn("bg-skeleton motion-reduce:animate-none", className)} />;
}
