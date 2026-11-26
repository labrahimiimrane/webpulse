import { Card } from "@/components/ui/card";
import { Container } from "@/components/layout/Container";

const STEPS = [
  {
    title: "Enter a URL",
    body: "Paste any public website and run the analysis.",
  },
  {
    title: "We run the audit",
    body: "Lighthouse lab tests run, plus real-user field data from Chrome when Google has it.",
  },
  {
    title: "Get your report",
    body: "Scores, Core Web Vitals and prioritized fixes, each with an explanation of why it matters.",
  },
];

// Static example values. Full class strings so Tailwind can detect them.
const EXAMPLE_SCORES = [
  { label: "Performance", value: 47, rating: "Poor", dial: "[--p:47%] [--c:var(--color-poor)]" },
  { label: "Accessibility", value: 94, rating: "Good", dial: "[--p:94%] [--c:var(--color-good)]" },
  { label: "Best Practices", value: 78, rating: "Needs improvement", dial: "[--p:78%] [--c:var(--color-ni)]" },
  { label: "SEO", value: 100, rating: "Good", dial: "[--p:100%] [--c:var(--color-good)]" },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-16 border-t py-16 md:py-20">
      <Container>
        <div className="mx-auto mb-12 max-w-155 text-center">
          <p className="font-mono text-xs font-medium tracking-widest text-primary uppercase">How it works</p>
          <h2 className="my-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            From URL to action plan in three steps
          </h2>
          <p className="text-muted-foreground">
            WebPulse runs a real Lighthouse audit through Google PageSpeed Insights and turns the raw
            output into a report anyone can read.
          </p>
        </div>

        <ol className="grid gap-4 md:grid-cols-3 md:gap-6">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <Card className="h-full gap-0 p-6">
                <span
                  className="mb-4 grid size-8 place-items-center rounded-lg bg-accent font-mono text-sm font-medium text-accent-foreground"
                  aria-hidden="true"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mb-1 text-base font-semibold">{step.title}</h3>
                <p className="text-sm text-muted-foreground">{step.body}</p>
              </Card>
            </li>
          ))}
        </ol>

        <figure className="mt-12">
          <figcaption className="mb-3 text-center text-xs font-medium tracking-wider text-muted-foreground uppercase">
            Example report
          </figcaption>
          <Card className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
            {EXAMPLE_SCORES.map((score) => (
              <div key={score.label} className="flex items-center gap-3">
                <div
                  className={`${score.dial} grid size-11 shrink-0 place-items-center rounded-full bg-[conic-gradient(var(--c)_var(--p),var(--color-track)_0)]`}
                  aria-hidden="true"
                >
                  <span className="grid size-8.5 place-items-center rounded-full bg-card font-mono text-sm font-semibold text-(--c)">
                    {score.value}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-semibold">{score.label}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="sr-only">Score {score.value}, </span>
                    {score.rating}
                  </p>
                </div>
              </div>
            ))}
          </Card>
        </figure>
      </Container>
    </section>
  );
}
