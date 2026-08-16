import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent, Button, Badge, Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui";
import { updatePayrollRunStatusAction } from "@/actions/payroll-run-actions";
import { formatCurrency, monthName } from "@/lib/utils";
import { Eye, ArrowLeft } from "lucide-react";
import Link from "next/link";

const STATUS_VARIANT: Record<string, "success" | "warning" | "info" | "default"> = {
  DRAFT: "default",
  PROCESSED: "info",
  APPROVED: "warning",
  PAID: "success",
};

export default async function PayrollRunDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requirePermission("payroll.run.manage");

  const run = await db.query.payrollRuns.findFirst({ where: eq(schema.payrollRuns.id, Number(id)) });
  if (!run || run.companyId !== ctx.activeCompanyId) notFound();

  const payslips = await db.query.payslips.findMany({
    where: eq(schema.payslips.payrollRunId, run.id),
    with: { employee: true },
    orderBy: (p, { asc }) => [asc(p.id)],
  });

  return (
    <div className="space-y-6">
      <Link href="/payroll/run" className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to payroll runs
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Payroll — {monthName(run.periodMonth)} {run.periodYear}
          </h1>
          <p className="text-sm text-slate-500">{payslips.length} employees</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={STATUS_VARIANT[run.status] ?? "default"}>{run.status}</Badge>
          {run.status === "PROCESSED" && (
            <form action={updatePayrollRunStatusAction.bind(null, run.id, "APPROVED")}>
              <Button type="submit" variant="secondary">
                Approve
              </Button>
            </form>
          )}
          {run.status === "APPROVED" && (
            <form action={updatePayrollRunStatusAction.bind(null, run.id, "PAID")}>
              <Button type="submit">Mark as paid</Button>
            </form>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-slate-500">Gross</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">{formatCurrency(run.totalGross)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-slate-500">Deductions</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">{formatCurrency(run.totalDeductions)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-slate-500">Net pay</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">{formatCurrency(run.totalNet)}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Payslips</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>Employee</Th>
                <Th>Basic</Th>
                <Th>Allowances</Th>
                <Th>Deductions</Th>
                <Th>Loan</Th>
                <Th>Net pay</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {payslips.map((p) => (
                <Tr key={p.id}>
                  <Td>
                    {p.employee.firstName} {p.employee.lastName}
                  </Td>
                  <Td>{formatCurrency(p.basicSalary)}</Td>
                  <Td className="text-emerald-600">+{formatCurrency(p.totalAllowances)}</Td>
                  <Td className="text-red-500">-{formatCurrency(p.totalDeductions)}</Td>
                  <Td>{Number(p.loanDeduction) > 0 ? formatCurrency(p.loanDeduction) : "—"}</Td>
                  <Td className="font-medium text-slate-900">{formatCurrency(p.netSalary)}</Td>
                  <Td>
                    <Link href={`/print/payslips/${p.id}`} target="_blank">
                      <Button variant="ghost" size="icon">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </Link>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
