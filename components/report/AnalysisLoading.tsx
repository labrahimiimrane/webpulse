import { Card } from "@/components/ui/card";
import { ElapsedTime } from "./ElapsedTime";

// Suspense fallback for /report. It's part of the static shell, so it can't read
// searchParams; the URL and device appear when the result streams in.
// PSI sends no progress events, so the bar is indeterminate rather than fake steps.
export function AnalysisLoading() {
  return (
    <div className="flex flex-col gap-5">
      <Card role="status" className="gap-4 p-6 ring-primary/40">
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
        <div className="relative h-1 overflow-hidden rounded-full bg-track" aria-hidden="true">
          <div className="absolute inset-y-0 w-1/3 animate-[analysis-progress_1.6s_ease-in-out_infinite] rounded-full bg-primary" />
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="items-center gap-3 p-6">
            <div className="size-28 animate-pulse rounded-full bg-skeleton" />
            <div className="h-3.5 w-24 animate-pulse rounded-md bg-skeleton" />
          </Card>
        ))}
      </div>
    </div>
  );
}
