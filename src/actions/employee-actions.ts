"use server";

import { db, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { requirePermission } from "@/lib/session";
import { revalidatePath } from "next/cache";

type ActionResult = { error?: string } | undefined;

// ---------------------------------------------------------------- Org structure quick-add
export async function createDepartmentAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.employees.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };
  const name = String(formData.get("name") || "").trim();
  if (!name) return { error: "Name is required" };
  await db.insert(schema.departments).values({ companyId: ctx.activeCompanyId, name });
  revalidatePath("/hr/employees");
}

export async function createPositionAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.employees.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };
  const title = String(formData.get("title") || "").trim();
  if (!title) return { error: "Title is required" };
  await db.insert(schema.positions).values({ companyId: ctx.activeCompanyId, title });
  revalidatePath("/hr/employees");
}

export async function createWorkplaceAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.employees.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };
  const name = String(formData.get("name") || "").trim();
  if (!name) return { error: "Name is required" };
  await db.insert(schema.workplaces).values({ companyId: ctx.activeCompanyId, name, address: String(formData.get("address") || "") });
  revalidatePath("/hr/employees");
}

// ---------------------------------------------------------------- Employees
export async function createEmployeeAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.employees.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };

  const employeeCode = String(formData.get("employeeCode") || "").trim();
  const firstName = String(formData.get("firstName") || "").trim();
  const lastName = String(formData.get("lastName") || "").trim();
  const joiningDate = String(formData.get("joiningDate") || "");
  const basicSalary = String(formData.get("basicSalary") || "0");

  if (!employeeCode || !firstName || !lastName || !joiningDate) {
    return { error: "Employee code, name and joining date are required." };
  }

  const existing = await db.query.employees.findFirst({
    where: and(eq(schema.employees.companyId, ctx.activeCompanyId), eq(schema.employees.employeeCode, employeeCode)),
  });
  if (existing) return { error: "An employee with this code already exists." };

  const departmentId = formData.get("departmentId") ? Number(formData.get("departmentId")) : null;
  const positionId = formData.get("positionId") ? Number(formData.get("positionId")) : null;
  const workplaceId = formData.get("workplaceId") ? Number(formData.get("workplaceId")) : null;

  const [employee] = await db
    .insert(schema.employees)
    .values({
      companyId: ctx.activeCompanyId,
      employeeCode,
      firstName,
      lastName,
      gender: (formData.get("gender") as "MALE" | "FEMALE" | "OTHER") || undefined,
      dob: (formData.get("dob") as string) || undefined,
      nationality: String(formData.get("nationality") || ""),
      personalEmail: String(formData.get("personalEmail") || ""),
      phone: String(formData.get("phone") || ""),
      joiningDate,
      contractType: (formData.get("contractType") as "LIMITED" | "UNLIMITED") || "LIMITED",
      departmentId,
      positionId,
      workplaceId,
      basicSalary,
      bankName: String(formData.get("bankName") || ""),
      bankAccountNo: String(formData.get("bankAccountNo") || ""),
      iban: String(formData.get("iban") || ""),
    })
    .returning();

  await db.insert(schema.employeePositionHistory).values({
    employeeId: employee.id,
    effectiveDate: joiningDate,
    departmentId,
    positionId,
    basicSalary,
    reason: "INITIAL",
    notes: "Joining salary",
  });

  // Default leave balances for current year for any FIXED_ANNUAL leave types
  const year = new Date().getFullYear();
  const leaveTypes = await db.query.leaveTypes.findMany({ where: eq(schema.leaveTypes.companyId, ctx.activeCompanyId) });
  for (const lt of leaveTypes) {
    if (lt.accrualType === "FIXED_ANNUAL") {
      await db.insert(schema.leaveBalances).values({
        employeeId: employee.id,
        leaveTypeId: lt.id,
        year,
        opening: "0",
        accrued: lt.defaultDaysPerYear,
        taken: "0",
      });
    }
  }

  revalidatePath("/hr/employees");
  return undefined;
}

export async function updateEmployeeProfileAction(employeeId: number, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.employees.manage");
  const employee = await db.query.employees.findFirst({ where: eq(schema.employees.id, employeeId) });
  if (!employee || employee.companyId !== ctx.activeCompanyId) return { error: "Employee not found." };

  await db
    .update(schema.employees)
    .set({
      firstName: String(formData.get("firstName") || employee.firstName),
      lastName: String(formData.get("lastName") || employee.lastName),
      gender: (formData.get("gender") as "MALE" | "FEMALE" | "OTHER") || employee.gender,
      dob: (formData.get("dob") as string) || employee.dob,
      nationality: String(formData.get("nationality") || ""),
      maritalStatus: String(formData.get("maritalStatus") || ""),
      personalEmail: String(formData.get("personalEmail") || ""),
      phone: String(formData.get("phone") || ""),
      emergencyContactName: String(formData.get("emergencyContactName") || ""),
      emergencyContactPhone: String(formData.get("emergencyContactPhone") || ""),
      bankName: String(formData.get("bankName") || ""),
      bankAccountNo: String(formData.get("bankAccountNo") || ""),
      iban: String(formData.get("iban") || ""),
      workplaceId: formData.get("workplaceId") ? Number(formData.get("workplaceId")) : null,
      managerId: formData.get("managerId") ? Number(formData.get("managerId")) : null,
      contractType: (formData.get("contractType") as "LIMITED" | "UNLIMITED") || employee.contractType,
    })
    .where(eq(schema.employees.id, employeeId));

  revalidatePath(`/hr/employees/${employeeId}`);
}

export async function recordPositionChangeAction(employeeId: number, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.employees.manage");
  const employee = await db.query.employees.findFirst({ where: eq(schema.employees.id, employeeId) });
  if (!employee || employee.companyId !== ctx.activeCompanyId) return { error: "Employee not found." };

  const effectiveDate = String(formData.get("effectiveDate") || "");
  const basicSalary = String(formData.get("basicSalary") || "");
  const reason = String(formData.get("reason") || "INCREMENT") as (typeof schema.positionChangeReasonEnum.enumValues)[number];
  const departmentId = formData.get("departmentId") ? Number(formData.get("departmentId")) : employee.departmentId;
  const positionId = formData.get("positionId") ? Number(formData.get("positionId")) : employee.positionId;

  if (!effectiveDate || !basicSalary) return { error: "Effective date and salary are required." };

  await db.insert(schema.employeePositionHistory).values({
    employeeId,
    effectiveDate,
    departmentId,
    positionId,
    basicSalary,
    reason,
    notes: String(formData.get("notes") || ""),
  });

  await db
    .update(schema.employees)
    .set({ departmentId, positionId, basicSalary })
    .where(eq(schema.employees.id, employeeId));

  revalidatePath(`/hr/employees/${employeeId}`);
}

export async function updateEmploymentStatusAction(employeeId: number, status: (typeof schema.employmentStatusEnum.enumValues)[number], exitDate?: string) {
  const ctx = await requirePermission("hr.employees.manage");
  const employee = await db.query.employees.findFirst({ where: eq(schema.employees.id, employeeId) });
  if (!employee || employee.companyId !== ctx.activeCompanyId) throw new Error("Not found");

  await db
    .update(schema.employees)
    .set({ employmentStatus: status, exitDate: status === "TERMINATED" || status === "RESIGNED" ? exitDate || new Date().toISOString().slice(0, 10) : null })
    .where(eq(schema.employees.id, employeeId));

  revalidatePath(`/hr/employees/${employeeId}`);
  revalidatePath("/hr/employees");
}
