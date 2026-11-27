import { cn } from "@/lib/utils";
import type { DetailsCell, DetailsTable as DetailsTableModel } from "@/lib/report/audit-details";

const CELL_CLASS: Record<DetailsCell["kind"], string> = {
  text: "",
  url: "max-w-105 break-all font-mono",
  code: "font-mono",
  number: "text-right font-mono whitespace-nowrap",
};

/**
 * Third-party values render as text only: URLs are never links, thumbnails never images.
 * The scroll wrapper is a labelled, focusable region so keyboard users can scroll wide tables.
 */
export function DetailsTable({ table, label }: { table: DetailsTableModel; label: string }) {
  const numericColumns = table.rows[0]?.map((cell) => cell.kind === "number") ?? [];
  return (
    <div className="mt-3">
      <div
        role="region"
        aria-label={`${label.replaceAll("`", "")} details`}
        tabIndex={0}
        className="overflow-x-auto rounded-md border print:overflow-visible focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <table className="w-full border-collapse text-xs">
          <thead className="bg-muted">
            <tr>
              {table.columns.map((column, i) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    "px-3 py-2 text-left font-medium whitespace-nowrap text-muted-foreground",
                    numericColumns[i] && "text-right",
                  )}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, r) => (
              <tr key={r} className="border-t">
                {row.map((cell, c) => (
                  <td key={table.columns[c].key} className={cn("px-3 py-2 align-top text-foreground", CELL_CLASS[cell.kind])}>
                    {cell.kind === "code" ? <code>{cell.display}</code> : cell.display}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.hiddenRowCount > 0 && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          and {table.hiddenRowCount} more {table.hiddenRowCount === 1 ? "row" : "rows"}
        </p>
      )}
    </div>
  );
}
