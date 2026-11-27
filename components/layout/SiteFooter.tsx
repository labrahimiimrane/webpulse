import { Container } from "@/components/layout/Container";

export function SiteFooter() {
  return (
    <footer className="border-t py-8 text-sm text-muted-foreground print:hidden">
      <Container className="flex flex-col gap-2 sm:flex-row sm:justify-between sm:gap-4">
        <span>© 2026 WebPulse</span>
        <span>Analysis data from Google PageSpeed Insights &amp; Lighthouse</span>
      </Container>
    </footer>
  );
}
