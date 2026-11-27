import { describe, expect, it } from "vitest";
import { MAX_DETAIL_ROWS, normalizeCell, parseDetailsTable } from "./audit-details";

describe("parseDetailsTable - opportunity", () => {
  it("normalizes url / bytes / ms columns using valueType and label", () => {
    const table = parseDetailsTable({
      type: "opportunity",
      headings: [
        { key: "url", valueType: "url", label: "URL" },
        { key: "totalBytes", valueType: "bytes", label: "Resource Size" },
        { key: "wastedMs", valueType: "ms", label: "Potential Savings" },
      ],
      items: [{ url: "https://site.test/hero.jpg", totalBytes: 12345, wastedMs: 1234.6 }],
    });
    expect(table).toEqual({
      columns: [
        { key: "url", label: "URL" },
        { key: "totalBytes", label: "Resource Size" },
        { key: "wastedMs", label: "Potential Savings" },
      ],
      rows: [
        [
          { kind: "url", display: "https://site.test/hero.jpg" },
          { kind: "number", display: "12.1 KiB" },
          { kind: "number", display: "1,235 ms" },
        ],
      ],
      hiddenRowCount: 0,
    });
  });
});

describe("parseDetailsTable - table", () => {
  it("normalizes every supported item type using itemType and text", () => {
    const table = parseDetailsTable({
      type: "table",
      headings: [
        { key: "t", itemType: "text", text: "Text" },
        { key: "n", itemType: "numeric", text: "Number" },
        { key: "c", itemType: "code", text: "Code" },
        { key: "node", itemType: "node", text: "Element" },
        { key: "src", itemType: "source-location", text: "Source" },
        { key: "link", itemType: "link", text: "Link" },
        { key: "thumb", itemType: "thumbnail", text: "Thumb" },
      ],
      items: [
        {
          t: "Hello",
          n: 1234.5678,
          c: "<script defer>",
          node: { type: "node", nodeLabel: "Newsletter email", snippet: '<input id="email">' },
          src: { type: "source-location", url: "https://site.test/app.js", line: 42 },
          link: { type: "link", text: "More info", url: "javascript:alert(1)" },
          thumb: "https://site.test/thumb.png",
        },
      ],
    });
    expect(table?.columns.map((c) => c.label)).toEqual(["Text", "Number", "Code", "Element", "Source", "Link", "Thumb"]);
    expect(table?.rows[0]).toEqual([
      { kind: "text", display: "Hello" },
      { kind: "number", display: "1,234.57" },
      { kind: "code", display: "<script defer>" },
      { kind: "code", display: "Newsletter email" },
      { kind: "url", display: "https://site.test/app.js:43" },
      { kind: "text", display: "More info" },
      { kind: "url", display: "https://site.test/thumb.png" },
    ]);
  });

  it("falls back from nodeLabel to snippet to selector", () => {
    expect(normalizeCell({ snippet: "<div>" }, "node")).toEqual({ kind: "code", display: "<div>" });
    expect(normalizeCell({ selector: "body > div" }, "node")).toEqual({ kind: "code", display: "body > div" });
  });

  it("skips headings whose key is null", () => {
    const table = parseDetailsTable({
      type: "table",
      headings: [{ key: null, label: "Group" }, { key: "url", valueType: "url", label: "URL" }],
      items: [{ url: "https://site.test/" }],
    });
    expect(table?.columns).toEqual([{ key: "url", label: "URL" }]);
  });

  it("uses the key when a heading has no label or text", () => {
    const table = parseDetailsTable({ type: "table", headings: [{ key: "wasted" }], items: [{ wasted: 1 }] });
    expect(table?.columns).toEqual([{ key: "wasted", label: "wasted" }]);
  });

  it.each([
    [undefined, "bytes"],
    [null, "ms"],
    ["oops", "numeric"],
    [{}, "node"],
    [{ line: 3 }, "source-location"],
    [{ url: "https://x" }, "link"],
    [{ nested: true }, "text"],
    ["", "url"],
  ])("renders %j in a %s column as —", (value, type) => {
    expect(normalizeCell(value, type)).toEqual({ kind: "text", display: "—" });
  });
});

describe("parseDetailsTable - limits and unsupported shapes", () => {
  it("renders at most 10 rows and counts the rest", () => {
    const items = Array.from({ length: 23 }, (_, i) => ({ url: `https://site.test/${i}` }));
    const table = parseDetailsTable({ type: "opportunity", headings: [{ key: "url", valueType: "url" }], items });
    expect(MAX_DETAIL_ROWS).toBe(10);
    expect(table?.rows).toHaveLength(10);
    expect(table?.hiddenRowCount).toBe(13);
  });

  it.each([
    ["list type", { type: "list", items: [] }],
    ["debugdata type", { type: "debugdata", items: [{ a: 1 }] }],
    ["missing type", { headings: [{ key: "a" }], items: [{ a: 1 }] }],
    ["headings not an array", { type: "table", headings: "x", items: [{ a: 1 }] }],
    ["items not an array", { type: "table", headings: [{ key: "a" }], items: "x" }],
    ["item not an object", { type: "table", headings: [{ key: "a" }], items: ["x"] }],
    ["zero headings", { type: "table", headings: [], items: [{ a: 1 }] }],
    ["only null-key headings", { type: "table", headings: [{ key: null }], items: [{ a: 1 }] }],
    ["zero items", { type: "table", headings: [{ key: "a" }], items: [] }],
    ["null", null],
    ["a string", "details"],
  ])("returns null for %s", (_label, details) => {
    expect(parseDetailsTable(details)).toBeNull();
  });
});

describe("parseDetailsTable - repeated heading keys", () => {
  it("keeps the first heading per key and keeps cells aligned", () => {
    const table = parseDetailsTable({
      type: "table",
      headings: [
        { key: "a", label: "First" },
        { key: "b", label: "B" },
        { key: "a", label: "Second" },
      ],
      items: [{ a: "x", b: "y" }],
    });
    expect(table?.columns).toEqual([
      { key: "a", label: "First" },
      { key: "b", label: "B" },
    ]);
    expect(table?.rows).toEqual([
      [
        { kind: "text", display: "x" },
        { kind: "text", display: "y" },
      ],
    ]);
  });

  it("returns unique column keys", () => {
    const table = parseDetailsTable({
      type: "table",
      headings: [{ key: "a" }, { key: "a" }, { key: "b" }, { key: "b" }, { key: "a" }],
      items: [{ a: "1", b: "2" }],
    });
    const keys = table?.columns.map((c) => c.key) ?? [];
    expect(keys).toEqual(["a", "b"]);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("still returns a one-column table when repeats sit next to an empty key", () => {
    const table = parseDetailsTable({
      type: "table",
      headings: [{ key: "" }, { key: "a" }, { key: "a" }],
      items: [{ a: "x" }],
    });
    expect(table).not.toBeNull();
    expect(table?.columns.map((c) => c.key)).toEqual(["a"]);
    expect(table?.rows[0]).toHaveLength(1);
  });
});
