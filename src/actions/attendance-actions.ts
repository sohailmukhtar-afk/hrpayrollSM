"use server";

import { db, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { requireContext, requirePermission } from "@/lib/session";
import { revalidatePath } from "next/cache";

type ActionResult = { error?: string } | undefined;

export async function createShiftTypeAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.shifts.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };

  const name = String(formData.get("name") || "").trim();
  const startTime = String(formData.get("startTime") || "09:00");
  const endTime = String(formData.get("endTime") || "18:00");
  if (!name) return { error: "Name is required." };

  const workingDays = formData.getAll("workingDays").map(Number);

  await db.insert(schema.shiftTypes).values({
    companyId: ctx.activeCompanyId,
    workplaceId: formData.get("workplaceId") ? Number(formData.get("workplaceId")) : null,
    name,
    startTime,
    endTime,
    breakMinutes: Number(formData.get("breakMinutes") || 60),
    workingDays: workingDays.length ? workingDays : [0, 1, 2, 3, 4],
  });

  revalidatePath("/hr/attendance");
}

export async function assignShiftAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.shifts.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };

  const employeeId = Number(formData.get("employeeId"));
  const shiftTypeId = Number(formData.get("shiftTypeId"));
  const effectiveFrom = String(formData.get("effectiveFrom") || new Date().toISOString().slice(0, 10));

  if (!employeeId || !shiftTypeId) return { error: "Employee and shift are required." };

  await db.insert(schema.shiftAssignments).values({ employeeId, shiftTypeId, effectiveFrom });
  revalidatePath("/hr/attendance");
}

export async function checkInAction() {
  const ctx = await requireContext();
  if (!ctx.employee) throw new Error("No employee record");
  const today = new Date().toISOString().slice(0, 10);

  const existing = await db.query.attendance.findFirst({
    where: and(eq(schema.attendance.employeeId, ctx.employee.id), eq(schema.attendance.date, today)),
  });

  const now = new Date();
  const isLate = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 15);

  if (existing) {
    await db
      .update(schema.attendance)
      .set({ checkIn: now, status: isLate ? "LATE" : "PRESENT" })
      .where(eq(schema.attendance.id, existing.id));
  } else {
    await db.insert(schema.attendance).values({
      employeeId: ctx.employee.id,
      date: today,
      checkIn: now,
      status: isLate ? "LATE" : "PRESENT",
    });
  }
  revalidatePath("/hr/attendance");
}

export async function checkOutAction() {
  const ctx = await requireContext();
  if (!ctx.employee) throw new Error("No employee record");
  const today = new Date().toISOString().slice(0, 10);

  const existing = await db.query.attendance.findFirst({
    where: and(eq(schema.attendance.employeeId, ctx.employee.id), eq(schema.attendance.date, today)),
  });
  if (!existing) return;

  await db.update(schema.attendance).set({ checkOut: new Date() }).where(eq(schema.attendance.id, existing.id));
  revalidatePath("/hr/attendance");
}

export async function markAttendanceAction(employeeId: number, date: string, status: (typeof schema.attendanceStatusEnum.enumValues)[number]) {
  const ctx = await requirePermission("hr.shifts.manage");
  const employee = await db.query.employees.findFirst({ where: eq(schema.employees.id, employeeId) });
  if (!employee || employee.companyId !== ctx.activeCompanyId) throw new Error("Not found");

  const existing = await db.query.attendance.findFirst({
    where: and(eq(schema.attendance.employeeId, employeeId), eq(schema.attendance.date, date)),
  });
  if (existing) {
    await db.update(schema.attendance).set({ status }).where(eq(schema.attendance.id, existing.id));
  } else {
    await db.insert(schema.attendance).values({ employeeId, date, status });
  }
  revalidatePath("/hr/attendance");
}
