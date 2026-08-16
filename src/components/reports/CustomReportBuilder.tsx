"use client";

import * as React from "react";
import { Card, CardContent, Button, Select, Checkbox, Table, Thead, Tbody, Tr, Th, Td, EmptyState } from "@/components/ui";
import { CsvDownloadButton } from "@/components/reports/CsvDownloadButton";
import { runCustomReportAction } from "@/actions/report-actions";
import { REPORT_FIELDS, type ReportEntity } from "@/lib/report-fields";
import { FileBarChart, Play } from "lucide-react";

const ENTITY_LABELS: Record<ReportEntity, string> = {
  employees: "Employees",
  leaveRequests: "Leave requests",
  documents: "Documents",
  loans: "Loans",
  payslips: "Payslips",
};

export function CustomReportBuilder() {
  const [entity, setEntity] = React.useState<ReportEntity>("employees");
  const [columns, setColumns] = React.useState<string[]>(REPORT_FIELDS.employees.map((f) => f.key));
  const [rows, setRows] = React.useState<Record<string, string | number>[] | null>(null);
  const [pending, startTransition] = React.useTransition();

  function toggleColumn(key: string) {
    setColumns((cols) => (cols.includes(key) ? cols.filter((c) => c !== key) : [...cols, key]));
  }

  function run() {
    startTransition(async () => {
      const result = await runCustomReportAction(entity, columns);
      setRows(result);
    });
  }

  const fields = REPORT_FIELDS[entity];

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-48">
            <label className="mb-1 block text-sm font-medium text-slate-700">Data source</label>
            <Select
              value={entity}
              onChange={(e) => {
                const val = e.target.value as ReportEntity;
                setEntity(val);
                setColumns(REPORT_FIELDS[val].map((f) => f.key));
                setRows(null);
              }}
            >
              {Object.entries(ENTITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <Button type="button" onClick={run} disabled={pending}>
            <Play className="h-4 w-4" /> {pending ? "Running…" : "Run report"}
          </Button>
          {rows && <CsvDownloadButton rows={rows} filename={`${entity}-report.csv`} />}
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Columns</p>
          <div className="flex flex-wrap gap-3">
            {fields.map((f) => (
              <label key={f.key} className="flex items-center gap-1.5 text-sm text-slate-600">
                <Checkbox checked={columns.includes(f.key)} onCheckedChange={() => toggleColumn(f.key)} />
                {f.label}
              </label>
            ))}
          </div>
        </div>

        {rows && (
          <div className="rounded-lg border border-slate-100">
            {rows.length === 0 ? (
              <EmptyState title="No results" icon={<FileBarChart className="h-8 w-8" />} />
            ) : (
              <Table>
                <Thead>
                  <Tr>
                    {columns.map((c) => (
                      <Th key={c}>{fields.find((f) => f.key === c)?.label ?? c}</Th>
                    ))}
                  </Tr>
                </Thead>
                <Tbody>
                  {rows.slice(0, 200).map((r, idx) => (
                    <Tr key={idx}>
                      {columns.map((c) => (
                        <Td key={c}>{r[c]}</Td>
                      ))}
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
