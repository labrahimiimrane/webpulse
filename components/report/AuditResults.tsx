import { ChevronDown } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  groupAuditsByCategory,
  type AuditResult,
  type AuditResults as AuditResultsModel,
  type AuditStatus,
  type CategoryAudits,
} from "@/lib/report/audits";
import { parseDetailsTable } from "@/lib/report/audit-details";
import { CATEGORY_LABEL, CATEGORY_ORDER, type Rating } from "@/lib/report/scores";
import { DetailsTable } from "./DetailsTable";
import { InlineMarkdown } from "./InlineMarkdown";
import { RATING_LABEL } from "./RatingIndicator";

const STATUS_WORD: Record<AuditStatus, string> = {
  opportunity: "Opportunity",
  failed: "Failed",
  passed: "Passed",
};

/** Shape plus color so status never depends on color alone. */
function StatusShape({ rating }: { rating: Rating }) {
  if (rating === "good") return <span className="size-2 shrink-0 rounded-full bg-good" aria-hidden="true" />;
  if (rating === "needs-improvement") return <span className="size-2 shrink-0 rounded-[1px] bg-ni" aria-hidden="true" />;
  return (
    <span
      className="size-0 shrink-0 border-x-[4.5px] border-b-8 border-x-transparent border-b-poor"
      aria-hidden="true"
    />
  );
}

function AuditRow({ audit }: { audit: AuditResult }) {
  const table = parseDetailsTable(audit.details);
  return (
    <li className="border-t first:border-t-0">
      <details className="group/audit">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none group-open/audit:bg-muted/60 [&::-webkit-details-marker]:hidden">
          <StatusShape rating={audit.rating} />
          <span className="min-w-0 flex-1">
            <span className="sr-only">{STATUS_WORD[audit.status]}: </span>
            {audit.title}
          </span>
          {audit.displayValue && (
            <span className="font-mono text-xs text-muted-foreground">{audit.displayValue}</span>
          )}
          {audit.savingsDisplay && (
            <span className={cn("font-mono text-xs font-medium", audit.rating === "poor" ? "text-poor" : "text-ni")}>
              <span className="sr-only">Estimated savings </span>−{audit.savingsDisplay}
            </span>
          )}
          <ChevronDown
            className="size-4 shrink-0 text-faint transition-transform group-open/audit:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="px-4 pt-1 pb-4 text-sm text-muted-foreground sm:pl-9">
          <p className="max-w-180">
            {audit.description ? <InlineMarkdown text={audit.description} /> : "No description provided."}
          </p>
          <p className="mt-2 text-xs">
            {audit.score === null ? "Not scored" : `Score ${audit.score} / 100 · ${RATING_LABEL[audit.rating]}`}
          </p>
          {table && <DetailsTable table={table} label={audit.title} />}
          <p className="mt-3 font-mono text-xs text-muted-foreground">Audit ID: {audit.id}</p>
        </div>
      </details>
    </li>
  );
}

function Group({ title, marker, audits }: { title: string; marker: Rating; audits: AuditResult[] }) {
  return (
    <div className="mb-5">
      <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        <StatusShape rating={marker} />
        {title} <span className="font-mono font-normal">({audits.length})</span>
      </h3>
      <Card className="gap-0 p-0">
        <ul>
          {audits.map((audit) => (
            <AuditRow key={audit.id} audit={audit} />
          ))}
        </ul>
      </Card>
    </div>
  );
}

function CategoryPanel({ audits }: { audits: CategoryAudits }) {
  const { opportunities, failed, passed } = audits;
  if (opportunities.length + failed.length + passed.length === 0) {
    return (
      <Card className="border border-dashed border-border bg-na-soft p-4 text-sm text-muted-foreground ring-0">
        No audits were returned for this category.
      </Card>
    );
  }
  return (
    <>
      {opportunities.length === 0 && failed.length === 0 && (
        <Card className="mb-5 bg-good-soft p-4 text-sm text-good ring-0">No failed audits in this category.</Card>
      )}
      {opportunities.length > 0 && (
        <Group title="Opportunities · estimated savings" marker="needs-improvement" audits={opportunities} />
      )}
      {failed.length > 0 && <Group title="Failed audits" marker="poor" audits={failed} />}
      {passed.length > 0 && (
        <details className="group mb-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <StatusShape rating="good" />
              Show {passed.length} passed audits
            </span>
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <Card className="mt-2 gap-0 p-0">
            <ul>
              {passed.map((audit) => (
                <AuditRow key={audit.id} audit={audit} />
              ))}
            </ul>
          </Card>
        </details>
      )}
    </>
  );
}

function TriggerCount({ audits }: { audits: CategoryAudits }) {
  const issues = audits.opportunities.length + audits.failed.length;
  const total = issues + audits.passed.length;
  if (total === 0) return <span className="sr-only">, no audits</span>;
  return (
    <>
      <span
        className={cn(
          "rounded-full px-1.5 py-px font-mono text-xs font-medium",
          issues > 0 ? "bg-poor-soft text-poor" : "bg-good-soft text-good",
        )}
        aria-hidden="true"
      >
        {issues}
      </span>
      <span className="sr-only">
        , {issues} {issues === 1 ? "issue" : "issues"}
      </span>
    </>
  );
}

export function AuditResults({ results }: { results: AuditResultsModel }) {
  const { opportunities, failed, passed, hiddenCount } = results;
  const total = opportunities.length + failed.length + passed.length;
  const byCategory = groupAuditsByCategory(results);

  return (
    <section aria-labelledby="audit-results-heading" className="mt-8">
      <div className="mb-4">
        <h2 id="audit-results-heading" className="text-lg font-semibold tracking-tight">
          Audit results
        </h2>
        {total > 0 && (
          <p className="mt-1 text-sm text-muted-foreground">
            {opportunities.length} opportunities · {failed.length} failed · {passed.length} passed
          </p>
        )}
      </div>

      {total === 0 ? (
        <Card className="border border-dashed border-border bg-na-soft p-4 text-sm text-muted-foreground ring-0">
          No audit details were returned for this analysis.
        </Card>
      ) : (
        <Tabs defaultValue="performance" className="gap-4">
          <div className="w-full overflow-x-auto border-b">
            <TabsList variant="line" aria-label="Audit categories" className="h-auto gap-0 pb-1">
              {CATEGORY_ORDER.map((key) => (
                <TabsTrigger
                  key={key}
                  value={key}
                  className="h-9 flex-none px-3 after:bg-primary"
                >
                  {CATEGORY_LABEL[key]}
                  <TriggerCount audits={byCategory[key]} />
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {CATEGORY_ORDER.map((key) => (
            <TabsContent key={key} value={key} className="text-base">
              <CategoryPanel audits={byCategory[key]} />
            </TabsContent>
          ))}
        </Tabs>
      )}

      {hiddenCount > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">
          {hiddenCount} informational or not-applicable {hiddenCount === 1 ? "check is" : "checks are"} not shown.
        </p>
      )}
    </section>
  );
}
