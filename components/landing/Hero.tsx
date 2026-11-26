import { Check } from "lucide-react";
import { AnalyzeForm } from "@/components/landing/AnalyzeForm";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/layout/Container";

const TRUST_POINTS = ["No sign-up", "Real Lighthouse data", "Mobile & desktop"];

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden pt-16 pb-12 text-center sm:pt-20 md:pt-24">
      <div
        aria-hidden="true"
        className="absolute inset-x-[10%] -top-1/3 -z-10 h-130 bg-[radial-gradient(closest-side,var(--color-accent),transparent)]"
      />
      <Container>
        <Badge className="mb-4 h-auto gap-1.5 bg-accent px-2.5 py-1 text-accent-foreground whitespace-normal">
          <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
          Free website audits, powered by Google PageSpeed Insights
        </Badge>

        <h1 className="mx-auto mb-4 max-w-195 text-4xl leading-[1.05] font-bold tracking-tighter text-balance sm:text-5xl md:text-[56px]">
          Check your website&apos;s <span className="text-primary">pulse</span> in seconds
        </h1>
        <p className="mx-auto mb-8 max-w-150 text-base text-muted-foreground sm:text-lg">
          Get clear scores for performance, accessibility, SEO and best practices, plus
          plain-language fixes you can act on today.
        </p>

        <AnalyzeForm />

        <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
          {TRUST_POINTS.map((point) => (
            <li key={point} className="inline-flex items-center gap-1.5">
              <Check className="size-4 text-good" aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
