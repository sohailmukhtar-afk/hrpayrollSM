import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq, desc } from "drizzle-orm";
import { Card, CardHeader, CardTitle, CardContent, Button, Select, Badge, Table, Thead, Tbody, Tr, Th, Td, EmptyState } from "@/components/ui";
import { FormDialog } from "@/components/forms/FormDialog";
import { processPayrollAction } from "@/actions/payroll-run-actions";
import { formatCurrency, monthName } from "@/lib/utils";
import { Banknote, Plus } from "lucide-react";
import Link from "next/link";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

const STATUS_VARIANT: Record<string, "success" | "warning" | "info" | "default"> = {
  DRAFT: "default",
  PROCESSED: "info",
  APPROVED: "warning",
  PAID: "success",
};

export default async function PayrollRunsPage() {
  const ctx = await requirePermission("payroll.run.manage");
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;

  const runs = await db.query.payrollRuns.findMany({
    where: eq(schema.payrollRuns.companyId, ctx.activeCompanyId),
    orderBy: [desc(schema.payrollRuns.periodYear), desc(schema.payrollRuns.periodMonth)],
  });

  const now = new Date();
  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Payroll Runs</h1>
          <p className="text-sm text-slate-500">Generate and review monthly payroll for {ctx.company?.name}.</p>
        </div>
        <FormDialog
          trigger={
            <Button>
              <Plus className="h-4 w-4" /> Run payroll
            </Button>
          }
          title="Run monthly payroll"
          description="This calculates salaries, allowances, deductions, and loan installments for every active employee."
          action={processPayrollAction}
          submitLabel="Process payroll"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Month</label>
              <Select name="periodMonth" defaultValue={String(now.getMonth() + 1)}>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {monthName(m)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Year</label>
              <Select name="periodYear" defaultValue={String(now.getFullYear())}>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </FormDialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {runs.length === 0 ? (
            <EmptyState title="No payroll runs yet" icon={<Banknote className="h-8 w-8" />} />
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Period</Th>
                  <Th>Gross</Th>
                  <Th>Deductions</Th>
                  <Th>Net</Th>
                  <Th>Status</Th>
                  <Th></Th>
                </Tr>
              </Thead>
              <Tbody>
                {runs.map((r) => (
                  <Tr key={r.id}>
                    <Td>
                      {monthName(r.periodMonth)} {r.periodYear}
                    </Td>
                    <Td>{formatCurrency(r.totalGross)}</Td>
                    <Td>{formatCurrency(r.totalDeductions)}</Td>
                    <Td className="font-medium text-slate-900">{formatCurrency(r.totalNet)}</Td>
                    <Td>
                      <Badge variant={STATUS_VARIANT[r.status] ?? "default"}>{r.status}</Badge>
                    </Td>
                    <Td>
                      <Link href={`/payroll/run/${r.id}`}>
                        <Button variant="outline" size="sm">
                          View
                        </Button>
                      </Link>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
