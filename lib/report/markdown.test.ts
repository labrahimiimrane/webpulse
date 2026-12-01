import { describe, expect, it } from "vitest";
import { parseInlineMarkdown, parseSafeHttpsUrl } from "./markdown";

const DOC = "https://developer.chrome.com/docs/lighthouse/performance/uses-responsive-images/";

describe("parseInlineMarkdown - basics", () => {
  it("returns [] for an empty string", () => {
    expect(parseInlineMarkdown("")).toEqual([]);
  });

  it("keeps plain text as one node", () => {
    expect(parseInlineMarkdown("Serve images that are appropriately sized.")).toEqual([
      { type: "text", value: "Serve images that are appropriately sized." },
    ]);
  });

  it("parses a Lighthouse-style Learn more link", () => {
    expect(parseInlineMarkdown(`Serve smaller images. [Learn more](${DOC}).`)).toEqual([
      { type: "text", value: "Serve smaller images. " },
      { type: "link", text: "Learn more", href: DOC },
      { type: "text", value: "." },
    ]);
  });

  it("parses several links with text between them", () => {
    expect(parseInlineMarkdown("See [A](https://a.dev) and [B](https://b.dev)!")).toEqual([
      { type: "text", value: "See " },
      { type: "link", text: "A", href: "https://a.dev/" },
      { type: "text", value: " and " },
      { type: "link", text: "B", href: "https://b.dev/" },
      { type: "text", value: "!" },
    ]);
  });

  it("parses inline code, including next to a link", () => {
    expect(parseInlineMarkdown("Add `[alt]` attributes. [Docs](https://web.dev/alt)")).toEqual([
      { type: "text", value: "Add " },
      { type: "code", value: "[alt]" },
      { type: "text", value: " attributes. " },
      { type: "link", text: "Docs", href: "https://web.dev/alt" },
    ]);
  });

  it("keeps backticks inside a link label as plain text", () => {
    expect(parseInlineMarkdown("[Use `defer`](https://web.dev/defer)")).toEqual([
      { type: "link", text: "Use `defer`", href: "https://web.dev/defer" },
    ]);
  });
});

describe("parseInlineMarkdown - unsafe links become their text", () => {
  it.each([
    "http://example.com",
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "//evil.com/x",
    "/relative/path",
    "relative.html",
    "",
    "vbscript:msgbox(1)",
    "ftp://example.com/file",
  ])("rejects %j", (href) => {
    const nodes = parseInlineMarkdown(`Read [this](${href}) now`);
    // Never a link; the label's words survive. Hrefs containing ")" end at the first ")"
    // per the grammar, so any leftover characters stay inert text.
    expect(nodes.every((n) => n.type === "text")).toBe(true);
    expect(nodes.map((n) => (n.type === "text" ? n.value : "")).join("")).toMatch(/^Read this/);
  });

  it("drops the URL entirely for a simple unsafe href", () => {
    expect(parseInlineMarkdown("Read [this](http://example.com) now")).toEqual([
      { type: "text", value: "Read this now" },
    ]);
  });

  it("does not form a link when the href contains whitespace", () => {
    expect(parseInlineMarkdown("[x](https://a.dev /evil)")).toEqual([
      { type: "text", value: "[x](https://a.dev /evil)" },
    ]);
  });

  it("never produces a link node with a non-https href", () => {
    const hostile = "[a](javascript:x) [b](data:x) [c](https://ok.dev) [d](HTTPS://Ok.Dev/Path)";
    const links = parseInlineMarkdown(hostile).filter((n) => n.type === "link");
    expect(links).toEqual([
      { type: "link", text: "c", href: "https://ok.dev/" },
      { type: "link", text: "d", href: "https://ok.dev/Path" },
    ]);
    for (const link of links) expect(new URL(link.href).protocol).toBe("https:");
  });
});

describe("parseInlineMarkdown - literal fallbacks", () => {
  it.each([
    ["unclosed bracket", "Look [here"],
    ["bracket without parens", "Look [here] now"],
    ["unclosed paren", "Look [here](https://a.dev"],
    ["unclosed backtick", "Use `code"],
    ["empty backticks", "Use `` here"],
  ])("%s stays literal", (_label, input) => {
    expect(parseInlineMarkdown(input)).toEqual([{ type: "text", value: input }]);
  });

  it("treats nested brackets literally without linking", () => {
    const input = "[a [b] c](https://x.dev)";
    expect(parseInlineMarkdown(input).some((n) => n.type === "link")).toBe(false);
  });

  it("keeps HTML-looking input as a text node", () => {
    const input = "<img src=x onerror=alert(1)><script>alert(1)</script>";
    expect(parseInlineMarkdown(input)).toEqual([{ type: "text", value: input }]);
  });
});

describe("parseInlineMarkdown - canonical hrefs (F-04)", () => {
  it.each([
    ["https:evil.com", "https://evil.com/"],
    ["https:/evil.com", "https://evil.com/"],
    ["\u0000https://x.dev", "https://x.dev/"],
    ["HTTPS://Ok.Dev/Path?q=1#frag", "https://ok.dev/Path?q=1#frag"],
  ])("emits the canonical absolute href for %j", (href, expected) => {
    const [node] = parseInlineMarkdown(`[a](${href})`);
    expect(node).toEqual({ type: "link", text: "a", href: expected });
    if (node.type !== "link") return;
    expect(node.href).toBe(new URL(node.href).href);
    expect(new URL(node.href).protocol).toBe("https:");
  });
});

describe("parseSafeHttpsUrl", () => {
  it.each([
    ["https://a.dev", true],
    ["HTTPS://A.DEV", true],
    ["http://a.dev", false],
    [" https://a.dev", true],
    ["javascript:alert(1)", false],
    ["//a.dev", false],
    ["", false],
  ])("%j -> %s", (href, safe) => {
    expect(parseSafeHttpsUrl(href) !== null).toBe(safe);
  });
});
