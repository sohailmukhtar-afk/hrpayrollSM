"use client";

import { Button } from "@/components/ui";
import { toCsv } from "@/lib/csv";
import { Download } from "lucide-react";

export function CsvDownloadButton({
  rows,
  filename,
  label = "Export CSV",
}: {
  rows: Record<string, string | number | null | undefined>[];
  filename: string;
  label?: string;
}) {
  function download() {
    const csv = toCsv(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={download} disabled={rows.length === 0}>
      <Download className="h-3.5 w-3.5" /> {label}
    </Button>
  );
}
