import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { ReportView } from "@/components/report/ReportView";
import fixture from "@/lib/pagespeed/fixtures/psi-preview.json";
import { psiResponseSchema } from "@/lib/pagespeed/schema";
import { parseStrategy } from "@/lib/website-url";

// Development-only: renders the full report from a static fixture so layouts can be
// checked without PageSpeed calls. Never records a recent analysis. A 404 outside dev.

export const metadata: Metadata = { title: "Report preview", robots: { index: false, follow: false } };

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function PreviewReport({ searchParams }: { searchParams: SearchParams }) {
  const strategy = parseStrategy((await searchParams).strategy);
  const data = psiResponseSchema.parse(fixture);
  return <ReportView data={data} url={data.lighthouseResult.requestedUrl} strategy={strategy} />;
}

export default function ReportPreviewPage({ searchParams }: { searchParams: SearchParams }) {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <Container className="py-8 sm:py-12">
      <p className="mb-5 flex items-start gap-2 rounded-lg border border-dashed bg-muted px-3 py-2 text-sm text-muted-foreground">
        <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          <span className="font-semibold text-foreground">Preview data.</span> This report comes from a local fixture,
          not Google. The header controls (Re-run, device switch, Analyze) open real analyses.
        </span>
      </p>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading preview…</p>}>
        <PreviewReport searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}
