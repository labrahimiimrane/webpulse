import { parseInlineMarkdown } from "@/lib/report/markdown";

/**
 * Renders Lighthouse's inline Markdown as React elements only (no raw HTML).
 * Links are guaranteed https by the parser and always open safely in a new tab.
 */
export function InlineMarkdown({ text }: { text: string }) {
  return (
    <>
      {parseInlineMarkdown(text).map((node, i) => {
        if (node.type === "code") {
          return (
            <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground">
              {node.value}
            </code>
          );
        }
        if (node.type === "link") {
          return (
            <a
              key={i}
              href={node.href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {node.text}
              <span aria-hidden="true"> ↗</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          );
        }
        return <span key={i}>{node.value}</span>;
      })}
    </>
  );
}
