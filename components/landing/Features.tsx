import { Activity, Gauge, Lightbulb, ListChecks, Lock, Smartphone, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/layout/Container";

const FEATURES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Gauge,
    title: "Four category scores",
    body: "Performance, accessibility, SEO and best practices, color-coded at a glance.",
  },
  {
    icon: Activity,
    title: "Core Web Vitals",
    body: "LCP, CLS and more, with lab and real-user field data kept clearly separate.",
  },
  {
    icon: ListChecks,
    title: "Detailed audits",
    body: "Passed, failed and opportunity audits, grouped by category and expandable.",
  },
  {
    icon: Lightbulb,
    title: "Actionable fixes",
    body: "Prioritized recommendations that explain the why, with links to the docs.",
  },
  {
    icon: Smartphone,
    title: "Mobile & desktop",
    body: "See how your site performs for both mobile and desktop visitors.",
  },
  {
    icon: Lock,
    title: "No account needed",
    body: "Analyze a site without signing up. Nothing is stored after your session.",
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-16 border-t py-16 md:py-20">
      <Container>
        <div className="mx-auto mb-12 max-w-155 text-center">
          <p className="font-mono text-xs font-medium tracking-widest text-primary uppercase">Features</p>
          <h2 className="my-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Everything you need to understand site quality
          </h2>
          <p className="text-muted-foreground">Built for site owners, developers, freelancers and agencies.</p>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <Card className="h-full gap-0 p-6">
                <span className="mb-4 grid size-9 place-items-center rounded-lg border bg-muted text-primary">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <h3 className="mb-1 text-base font-semibold">{title}</h3>
                <p className="text-sm text-muted-foreground">{body}</p>
              </Card>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
