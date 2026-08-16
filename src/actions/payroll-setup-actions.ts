"use server";

import { db, schema } from "@/db";
import { eq, and } from "drizzle-orm";
import { requirePermission } from "@/lib/session";
import { revalidatePath } from "next/cache";

type ActionResult = { error?: string } | undefined;

export async function createComponentTypeAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("payroll.types.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };

  const name = String(formData.get("name") || "").trim();
  if (!name) return { error: "Name is required." };

  await db.insert(schema.allowanceDeductionTypes).values({
    companyId: ctx.activeCompanyId,
    name,
    category: (formData.get("category") as "ALLOWANCE" | "DEDUCTION") || "ALLOWANCE",
    calcType: (formData.get("calcType") as "FIXED" | "PERCENT_OF_BASIC" | "PERCENT_OF_GROSS") || "FIXED",
    defaultValue: String(formData.get("defaultValue") || "0"),
    taxable: formData.get("taxable") === "on",
    recurring: formData.get("recurring") !== "off",
    countsForGratuity: formData.get("countsForGratuity") === "on",
  });

  revalidatePath("/payroll/types");
}

export async function deleteComponentTypeAction(typeId: number) {
  const ctx = await requirePermission("payroll.types.manage");
  const type = await db.query.allowanceDeductionTypes.findFirst({ where: eq(schema.allowanceDeductionTypes.id, typeId) });
  if (!type || type.companyId !== ctx.activeCompanyId) throw new Error("Not found");
  await db.delete(schema.allowanceDeductionTypes).where(eq(schema.allowanceDeductionTypes.id, typeId));
  revalidatePath("/payroll/types");
  revalidatePath("/payroll/salary");
}

export async function assignSalaryComponentAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("payroll.salary.manage");
  const employeeId = Number(formData.get("employeeId"));
  const typeId = Number(formData.get("typeId"));
  const value = String(formData.get("value") || "0");
  const effectiveFrom = String(formData.get("effectiveFrom") || new Date().toISOString().slice(0, 10));

  const employee = await db.query.employees.findFirst({ where: eq(schema.employees.id, employeeId) });
  if (!employee || employee.companyId !== ctx.activeCompanyId) return { error: "Employee not found." };

  const existing = await db.query.employeeSalaryComponents.findFirst({
    where: and(eq(schema.employeeSalaryComponents.employeeId, employeeId), eq(schema.employeeSalaryComponents.typeId, typeId)),
  });

  if (existing) {
    await db.update(schema.employeeSalaryComponents).set({ value, effectiveFrom }).where(eq(schema.employeeSalaryComponents.id, existing.id));
  } else {
    await db.insert(schema.employeeSalaryComponents).values({ employeeId, typeId, value, effectiveFrom });
  }

  revalidatePath("/payroll/salary");
}

export async function removeSalaryComponentAction(componentId: number) {
  const ctx = await requirePermission("payroll.salary.manage");
  const comp = await db.query.employeeSalaryComponents.findFirst({ where: eq(schema.employeeSalaryComponents.id, componentId), with: { employee: true } });
  if (!comp || comp.employee.companyId !== ctx.activeCompanyId) throw new Error("Not found");
  await db.delete(schema.employeeSalaryComponents).where(eq(schema.employeeSalaryComponents.id, componentId));
  revalidatePath("/payroll/salary");
}

export async function updateBasicSalaryAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("payroll.salary.manage");
  const employeeId = Number(formData.get("employeeId"));
  const basicSalary = String(formData.get("basicSalary") || "0");

  const employee = await db.query.employees.findFirst({ where: eq(schema.employees.id, employeeId) });
  if (!employee || employee.companyId !== ctx.activeCompanyId) return { error: "Employee not found." };

  await db.update(schema.employees).set({ basicSalary }).where(eq(schema.employees.id, employeeId));
  await db.insert(schema.employeePositionHistory).values({
    employeeId,
    effectiveDate: new Date().toISOString().slice(0, 10),
    departmentId: employee.departmentId,
    positionId: employee.positionId,
    basicSalary,
    reason: "CORRECTION",
    notes: "Basic salary updated from Salary Structures page",
  });

  revalidatePath("/payroll/salary");
}
