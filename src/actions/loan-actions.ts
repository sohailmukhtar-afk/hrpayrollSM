"use server";

import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { requireContext, requirePermission } from "@/lib/session";
import { revalidatePath } from "next/cache";

type ActionResult = { error?: string } | undefined;

function addMonths(date: Date, months: number) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

export async function requestLoanAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requireContext();
  if (!ctx.employee || !ctx.activeCompanyId) return { error: "You don't have an employee record in this company." };

  const principal = Number(formData.get("principal") || 0);
  const tenorMonths = Number(formData.get("tenorMonths") || 0);
  const reason = String(formData.get("reason") || "");

  if (principal <= 0 || tenorMonths <= 0) return { error: "Enter a valid amount and tenor." };

  await db.insert(schema.loans).values({
    employeeId: ctx.employee.id,
    companyId: ctx.activeCompanyId,
    principal: String(principal),
    tenorMonths,
    monthlyInstallment: (principal / tenorMonths).toFixed(2),
    reason,
    status: "PENDING",
  });

  revalidatePath("/payroll/loans");
}

export async function createLoanAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("payroll.loans.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };

  const employeeId = Number(formData.get("employeeId"));
  const principal = Number(formData.get("principal") || 0);
  const tenorMonths = Number(formData.get("tenorMonths") || 0);
  const disbursementDate = String(formData.get("disbursementDate") || "");
  const reason = String(formData.get("reason") || "");

  if (!employeeId || principal <= 0 || tenorMonths <= 0 || !disbursementDate) {
    return { error: "All fields are required and must be valid." };
  }

  const [loan] = await db
    .insert(schema.loans)
    .values({
      employeeId,
      companyId: ctx.activeCompanyId,
      principal: String(principal),
      tenorMonths,
      monthlyInstallment: (principal / tenorMonths).toFixed(2),
      disbursementDate,
      reason,
      status: "ACTIVE",
      approvedBy: Number(ctx.user.id),
    })
    .returning();

  await generateInstallments(loan);

  revalidatePath("/payroll/loans");
}

async function generateInstallments(loan: typeof schema.loans.$inferSelect) {
  const start = loan.disbursementDate ? new Date(loan.disbursementDate) : new Date();
  for (let i = 1; i <= loan.tenorMonths; i++) {
    const due = addMonths(start, i);
    await db.insert(schema.loanInstallments).values({
      loanId: loan.id,
      installmentNo: i,
      dueMonth: due.getMonth() + 1,
      dueYear: due.getFullYear(),
      amount: loan.monthlyInstallment,
      status: "PENDING",
    });
  }
}

export async function approveLoanAction(loanId: number, disbursementDate: string) {
  const ctx = await requirePermission("payroll.loans.manage");
  const loan = await db.query.loans.findFirst({ where: eq(schema.loans.id, loanId) });
  if (!loan || loan.companyId !== ctx.activeCompanyId) throw new Error("Not found");

  const [updated] = await db
    .update(schema.loans)
    .set({ status: "ACTIVE", disbursementDate, approvedBy: Number(ctx.user.id) })
    .where(eq(schema.loans.id, loanId))
    .returning();

  await generateInstallments(updated);
  revalidatePath("/payroll/loans");
}

export async function rejectLoanAction(loanId: number) {
  const ctx = await requirePermission("payroll.loans.manage");
  const loan = await db.query.loans.findFirst({ where: eq(schema.loans.id, loanId) });
  if (!loan || loan.companyId !== ctx.activeCompanyId) throw new Error("Not found");
  await db.update(schema.loans).set({ status: "REJECTED" }).where(eq(schema.loans.id, loanId));
  revalidatePath("/payroll/loans");
}

export async function waiveInstallmentAction(installmentId: number) {
  await requirePermission("payroll.loans.manage");
  await db.update(schema.loanInstallments).set({ status: "WAIVED" }).where(eq(schema.loanInstallments.id, installmentId));
  revalidatePath("/payroll/loans");
}
