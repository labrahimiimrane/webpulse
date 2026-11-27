"use client";

import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Opens the browser's print dialog; the print styles lay the report out for "Save as PDF". */
export function ExportPdfButton() {
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
      <FileDown aria-hidden="true" />
      Export PDF
    </Button>
  );
}
