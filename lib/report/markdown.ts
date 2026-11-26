// Tiny, safe inline Markdown for Lighthouse descriptions: only [label](https://…) links
// and `code`. Output is data for React; never HTML. Pure and client-safe.

export type InlineNode =
  | { type: "text"; value: string }
  | { type: "code"; value: string }
  /** href is always an absolute https: URL. */
  | { type: "link"; text: string; href: string };

/** The parsed URL when href is an absolute https: URL (WHATWG parser, no prefix matching), else null. */
export function parseSafeHttpsUrl(href: string): URL | null {
  try {
    const url = new URL(href);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

/** True only for absolute https: URLs. */
export function isSafeHttpsUrl(href: string): boolean {
  return parseSafeHttpsUrl(href) !== null;
}

export function parseInlineMarkdown(input: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  const pushText = (value: string) => {
    if (!value) return;
    const last = nodes[nodes.length - 1];
    if (last?.type === "text") last.value += value;
    else nodes.push({ type: "text", value });
  };

  let i = 0;
  while (i < input.length) {
    const ch = input[i];

    if (ch === "`") {
      const close = input.indexOf("`", i + 1);
      if (close > i + 1) {
        nodes.push({ type: "code", value: input.slice(i + 1, close) });
        i = close + 1;
        continue;
      }
    }

    if (ch === "[") {
      const labelEnd = input.indexOf("]", i + 1);
      if (labelEnd !== -1 && input[labelEnd + 1] === "(") {
        const hrefEnd = input.indexOf(")", labelEnd + 2);
        const href = hrefEnd === -1 ? "" : input.slice(labelEnd + 2, hrefEnd);
        if (hrefEnd !== -1 && !/\s/.test(href)) {
          const label = input.slice(i + 1, labelEnd);
          // Emit the canonical href of the URL that was checked, so the browser can't resolve
          // the raw string differently (e.g. "https:evil.com" as a page-relative path).
          const url = href ? parseSafeHttpsUrl(href) : null;
          if (url) nodes.push({ type: "link", text: label, href: url.href });
          else pushText(label); // unsafe or empty href: keep the words, drop the URL
          i = hrefEnd + 1;
          continue;
        }
      }
    }

    pushText(ch);
    i += 1;
  }
  return nodes;
}
