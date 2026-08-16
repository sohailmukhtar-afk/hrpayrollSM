import { requireContext } from "@/lib/session";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { formatCurrency, formatDate, monthName } from "@/lib/utils";
import { PrintButton } from "@/components/print/PrintButton";
import { can } from "@/lib/permissions";

export default async function PayslipPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireContext();

  const payslip = await db.query.payslips.findFirst({
    where: eq(schema.payslips.id, Number(id)),
    with: { employee: true, payrollRun: true, lines: true },
  });
  if (!payslip) notFound();

  const canManage = ctx.user.isPlatformAdmin || can(ctx.membership, "payroll.run.manage");
  const isOwner = ctx.employee?.id === payslip.employeeId;
  if (payslip.employee.companyId !== ctx.activeCompanyId) notFound();
  if (!canManage && !isOwner) redirect("/dashboard");

  const allowanceLines = payslip.lines.filter((l) => l.category === "ALLOWANCE");
  const deductionLines = payslip.lines.filter((l) => l.category === "DEDUCTION");

  return (
    <div>
      <PrintButton />
      <div className="rounded-xl border border-slate-200 bg-white p-10 shadow-sm print:border-0 print:shadow-none">
        <div className="mb-6 flex items-center justify-between border-b border-slate-200 pb-6">
          <div>
            <p className="text-lg font-semibold text-slate-900">{ctx.company?.name}</p>
            <p className="text-sm text-slate-500">{ctx.company?.address}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium text-slate-700">Payslip</p>
            <p className="text-sm text-slate-500">
              {monthName(payslip.payrollRun.periodMonth)} {payslip.payrollRun.periodYear}
            </p>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs text-slate-400">Employee</p>
            <p className="font-medium text-slate-800">
              {payslip.employee.firstName} {payslip.employee.lastName}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Employee code</p>
            <p className="font-medium text-slate-800">{payslip.employee.employeeCode}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Joining date</p>
            <p className="font-medium text-slate-800">{formatDate(payslip.employee.joiningDate)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Bank account</p>
            <p className="font-medium text-slate-800">
              {payslip.employee.bankName} {payslip.employee.bankAccountNo ? `— ${payslip.employee.bankAccountNo}` : ""}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Earnings</p>
            <div className="space-y-1.5 text-sm">
              <Row label="Basic salary" value={payslip.basicSalary} />
              {allowanceLines.map((l) => (
                <Row key={l.id} label={l.label} value={l.amount} />
              ))}
              <Row label="Gross salary" value={payslip.grossSalary} bold />
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Deductions</p>
            <div className="space-y-1.5 text-sm">
              {deductionLines.length === 0 && <p className="text-slate-400">No deductions</p>}
              {deductionLines.map((l) => (
                <Row key={l.id} label={l.label} value={l.amount} />
              ))}
              <Row label="Total deductions" value={payslip.totalDeductions} bold />
            </div>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-between rounded-lg bg-slate-900 px-5 py-4 text-white">
          <span className="text-sm font-medium">Net pay</span>
          <span className="text-lg font-semibold">{formatCurrency(payslip.netSalary)}</span>
        </div>

        <p className="mt-6 text-xs text-slate-400">
          This is a system-generated payslip and does not require a signature.
        </p>
      </div>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-3 ${bold ? "border-t border-slate-200 pt-1.5 font-semibold text-slate-900" : "text-slate-600"}`}>
      <span>{label}</span>
      <span className="whitespace-nowrap">{formatCurrency(value)}</span>
    </div>
  );
}
