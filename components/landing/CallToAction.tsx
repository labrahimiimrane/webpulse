import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/layout/Container";

export function CallToAction() {
  return (
    <section className="border-t py-16 md:py-20">
      <Container>
        <Card className="items-center gap-0 px-6 py-12 text-center">
          <h2 className="mb-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Ready to see how your site scores?
          </h2>
          <p className="mb-6 text-muted-foreground">It&apos;s free and takes less than a minute.</p>
          <Button asChild size="lg" className="h-10 px-5">
            {/* Jumps to the hero analyze card; the input is the first focusable element there. */}
            <a href="#analyze">Analyze your website</a>
          </Button>
        </Card>
      </Container>
    </section>
  );
}
