"use server";

import { db, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { requirePermission } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

type ActionResult = { error?: string } | undefined;

export async function processPayrollAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("payroll.run.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };

  const periodMonth = Number(formData.get("periodMonth"));
  const periodYear = Number(formData.get("periodYear"));
  if (!periodMonth || !periodYear) return { error: "Select a valid period." };

  const existing = await db.query.payrollRuns.findFirst({
    where: and(
      eq(schema.payrollRuns.companyId, ctx.activeCompanyId),
      eq(schema.payrollRuns.periodMonth, periodMonth),
      eq(schema.payrollRuns.periodYear, periodYear)
    ),
  });
  if (existing) return { error: "Payroll for this period has already been generated." };

  const employees = await db.query.employees.findMany({
    where: and(eq(schema.employees.companyId, ctx.activeCompanyId), eq(schema.employees.employmentStatus, "ACTIVE")),
  });

  const [run] = await db
    .insert(schema.payrollRuns)
    .values({
      companyId: ctx.activeCompanyId,
      periodMonth,
      periodYear,
      status: "PROCESSED",
      processedAt: new Date(),
      processedBy: Number(ctx.user.id),
    })
    .returning();

  let totalGross = 0;
  let totalDeductions = 0;
  let totalNet = 0;

  for (const emp of employees) {
    const components = await db.query.employeeSalaryComponents.findMany({
      where: eq(schema.employeeSalaryComponents.employeeId, emp.id),
      with: { type: true },
    });

    const basic = Number(emp.basicSalary);
    let totalAllowances = 0;
    let totalDeductionsForEmp = 0;
    const lines: { typeId: number | null; label: string; category: "ALLOWANCE" | "DEDUCTION"; amount: number }[] = [];

    for (const c of components) {
      const gross = basic; // gross-percentage components computed against basic+allowances-so-far is out of scope; use basic for simplicity
      let amount = Number(c.value);
      if (c.type.calcType === "PERCENT_OF_BASIC") amount = (basic * Number(c.value)) / 100;
      if (c.type.calcType === "PERCENT_OF_GROSS") amount = (gross * Number(c.value)) / 100;

      lines.push({ typeId: c.typeId, label: c.type.name, category: c.type.category, amount });
      if (c.type.category === "ALLOWANCE") totalAllowances += amount;
      else totalDeductionsForEmp += amount;
    }

    // Loan installments due this period
    const dueInstallments = await db.query.loanInstallments.findMany({
      where: and(eq(schema.loanInstallments.dueMonth, periodMonth), eq(schema.loanInstallments.dueYear, periodYear)),
      with: { loan: true },
    });
    const myInstallments = dueInstallments.filter((i) => i.loan.employeeId === emp.id && i.loan.companyId === ctx.activeCompanyId && i.status === "PENDING");
    const loanDeduction = myInstallments.reduce((s, i) => s + Number(i.amount), 0);

    const grossSalary = basic + totalAllowances;
    const totalDeductAll = totalDeductionsForEmp + loanDeduction;
    const netSalary = grossSalary - totalDeductAll;

    const [payslip] = await db
      .insert(schema.payslips)
      .values({
        payrollRunId: run.id,
        employeeId: emp.id,
        basicSalary: String(basic),
        totalAllowances: String(totalAllowances),
        totalDeductions: String(totalDeductAll),
        loanDeduction: String(loanDeduction),
        grossSalary: String(grossSalary),
        netSalary: String(netSalary),
      })
      .returning();

    for (const l of lines) {
      await db.insert(schema.payslipLines).values({
        payslipId: payslip.id,
        typeId: l.typeId,
        label: l.label,
        category: l.category,
        amount: String(l.amount),
      });
    }
    if (loanDeduction > 0) {
      await db.insert(schema.payslipLines).values({
        payslipId: payslip.id,
        typeId: null,
        label: "Loan installment",
        category: "DEDUCTION",
        amount: String(loanDeduction),
      });
      for (const inst of myInstallments) {
        await db.update(schema.loanInstallments).set({ status: "DEDUCTED", payslipId: payslip.id }).where(eq(schema.loanInstallments.id, inst.id));
      }
      // Close the loan if this was the final installment
      const loanId = myInstallments[0]?.loan.id;
      if (loanId) {
        const allForLoan = await db.query.loanInstallments.findMany({ where: eq(schema.loanInstallments.loanId, loanId) });
        if (allForLoan.every((i) => i.status !== "PENDING")) {
          await db.update(schema.loans).set({ status: "CLOSED" }).where(eq(schema.loans.id, loanId));
        }
      }
    }

    totalGross += grossSalary;
    totalDeductions += totalDeductAll;
    totalNet += netSalary;
  }

  await db
    .update(schema.payrollRuns)
    .set({ totalGross: String(totalGross), totalDeductions: String(totalDeductions), totalNet: String(totalNet) })
    .where(eq(schema.payrollRuns.id, run.id));

  // Notify company admins
  const admins = await db.query.companyMemberships.findMany({ where: eq(schema.companyMemberships.companyId, ctx.activeCompanyId) });
  for (const a of admins.filter((m) => m.role === "COMPANY_ADMIN")) {
    await db.insert(schema.notifications).values({
      userId: a.userId,
      companyId: ctx.activeCompanyId,
      type: "PAYROLL_PROCESSED",
      title: "Payroll processed",
      message: `Payroll for ${periodMonth}/${periodYear} has been processed — ${employees.length} employees, net total ${totalNet.toFixed(2)} AED.`,
      link: `/payroll/run/${run.id}`,
    });
  }

  revalidatePath("/payroll/run");
  redirect(`/payroll/run/${run.id}`);
}

export async function updatePayrollRunStatusAction(runId: number, status: (typeof schema.payrollStatusEnum.enumValues)[number]) {
  const ctx = await requirePermission("payroll.run.manage");
  const run = await db.query.payrollRuns.findFirst({ where: eq(schema.payrollRuns.id, runId) });
  if (!run || run.companyId !== ctx.activeCompanyId) throw new Error("Not found");
  await db.update(schema.payrollRuns).set({ status }).where(eq(schema.payrollRuns.id, runId));
  revalidatePath(`/payroll/run/${runId}`);
  revalidatePath("/payroll/run");
}
