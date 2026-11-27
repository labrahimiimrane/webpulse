// Normalizes Lighthouse `table` / `opportunity` details into display-only text cells.
// URLs and thumbnails stay text: never links or images. Pure and client-safe.
import { z } from "zod";
import { formatMetricValue } from "./metrics";

export type CellKind = "text" | "url" | "code" | "number";
export type DetailsCell = { kind: CellKind; display: string };
export type DetailsTable = {
  columns: { key: string; label: string }[];
  /** At most MAX_DETAIL_ROWS. */
  rows: DetailsCell[][];
  hiddenRowCount: number;
};

/** UI decision recorded in the feature 12 spec. */
export const MAX_DETAIL_ROWS = 10;

const EMPTY: DetailsCell = { kind: "text", display: "—" };

const headingSchema = z.looseObject({
  key: z.string().nullable().optional(),
  label: z.unknown().optional(),
  text: z.unknown().optional(),
  valueType: z.string().optional(),
  itemType: z.string().optional(),
});

const detailsSchema = z.looseObject({
  type: z.enum(["table", "opportunity"]),
  headings: z.array(headingSchema),
  items: z.array(z.record(z.string(), z.unknown())),
});

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const kibFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const isFiniteNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const nonEmptyString = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const field = (v: unknown, name: string): unknown =>
  typeof v === "object" && v !== null ? (v as Record<string, unknown>)[name] : undefined;

export function normalizeCell(value: unknown, type: string | undefined): DetailsCell {
  switch (type) {
    case "url":
    case "thumbnail":
      return nonEmptyString(value) ? { kind: "url", display: value } : EMPTY;
    case "bytes":
      return isFiniteNumber(value) ? { kind: "number", display: `${kibFormat.format(value / 1024)} KiB` } : EMPTY;
    case "ms":
    case "timespanMs":
      return isFiniteNumber(value) ? { kind: "number", display: formatMetricValue(value, "ms") } : EMPTY;
    case "numeric":
      return isFiniteNumber(value) ? { kind: "number", display: numberFormat.format(value) } : EMPTY;
    case "code":
      return nonEmptyString(value) ? { kind: "code", display: value } : EMPTY;
    case "node": {
      const label = [field(value, "nodeLabel"), field(value, "snippet"), field(value, "selector")].find(nonEmptyString);
      return label ? { kind: "code", display: label } : EMPTY;
    }
    case "source-location": {
      const url = field(value, "url");
      const line = field(value, "line");
      if (!nonEmptyString(url)) return EMPTY;
      return { kind: "url", display: isFiniteNumber(line) ? `${url}:${line + 1}` : url };
    }
    case "link": {
      const text = field(value, "text");
      return nonEmptyString(text) ? { kind: "text", display: text } : EMPTY;
    }
    default:
      if (nonEmptyString(value)) return { kind: "text", display: value };
      if (isFiniteNumber(value)) return { kind: "text", display: String(value) };
      return EMPTY;
  }
}

function labelOf(heading: z.infer<typeof headingSchema>, key: string): string {
  if (nonEmptyString(heading.label)) return heading.label;
  if (nonEmptyString(heading.text)) return heading.text;
  return key;
}

export function parseDetailsTable(details: unknown): DetailsTable | null {
  const parsed = detailsSchema.safeParse(details);
  if (!parsed.success) return null;

  // First heading per key wins: a repeated key would only duplicate a column and
  // collide as a React key in DetailsTable.
  const seenKeys = new Set<string>();
  const headings = parsed.data.headings.filter((h): h is typeof h & { key: string } => {
    if (typeof h.key !== "string" || h.key === "" || seenKeys.has(h.key)) return false;
    seenKeys.add(h.key);
    return true;
  });
  if (headings.length === 0 || parsed.data.items.length === 0) return null;

  const columns = headings.map((h) => ({ key: h.key, label: labelOf(h, h.key) }));
  const rows = parsed.data.items
    .slice(0, MAX_DETAIL_ROWS)
    .map((item) => headings.map((h) => normalizeCell(item[h.key], h.valueType ?? h.itemType)));

  return { columns, rows, hiddenRowCount: Math.max(0, parsed.data.items.length - MAX_DETAIL_ROWS) };
}
