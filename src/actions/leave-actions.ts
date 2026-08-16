"use server";

import { db, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { requireContext, requirePermission } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { sendEmail } from "@/lib/email";

type ActionResult = { error?: string } | undefined;

function countWorkingDays(start: Date, end: Date, weekendDays: number[]): number {
  let count = 0;
  const cur = new Date(start);
  while (cur <= end) {
    if (!weekendDays.includes(cur.getDay())) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

export async function createLeaveTypeAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.employees.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };

  const name = String(formData.get("name") || "").trim();
  const code = String(formData.get("code") || "").trim().toUpperCase();
  if (!name || !code) return { error: "Name and code are required." };

  await db.insert(schema.leaveTypes).values({
    companyId: ctx.activeCompanyId,
    name,
    code,
    accrualType: (formData.get("accrualType") as "FIXED_ANNUAL" | "MONTHLY_ACCRUAL" | "UNPAID") || "FIXED_ANNUAL",
    defaultDaysPerYear: String(formData.get("defaultDaysPerYear") || "0"),
    carryForwardAllowed: formData.get("carryForwardAllowed") === "on",
    maxCarryForward: String(formData.get("maxCarryForward") || "0"),
    paid: formData.get("paid") === "on",
    requiresApproval: true,
  });

  revalidatePath("/hr/leave");
}

export async function applyLeaveAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requireContext();
  if (!ctx.employee) return { error: "You don't have an employee record in this company." };

  const leaveTypeId = Number(formData.get("leaveTypeId"));
  const startDate = String(formData.get("startDate") || "");
  const endDate = String(formData.get("endDate") || "");
  const reason = String(formData.get("reason") || "");

  if (!leaveTypeId || !startDate || !endDate) return { error: "All fields are required." };
  if (new Date(endDate) < new Date(startDate)) return { error: "End date must be after start date." };

  const weekendDays = ctx.company?.weekendDays ?? [5, 6];
  const days = countWorkingDays(new Date(startDate), new Date(endDate), weekendDays);
  if (days <= 0) return { error: "Selected range has no working days." };

  await db.insert(schema.leaveRequests).values({
    employeeId: ctx.employee.id,
    leaveTypeId,
    startDate,
    endDate,
    days: String(days),
    reason,
    status: "PENDING",
  });

  // Notify approvers (company admins + HR managers)
  if (ctx.activeCompanyId) {
    const approvers = await db.query.companyMemberships.findMany({
      where: and(eq(schema.companyMemberships.companyId, ctx.activeCompanyId)),
    });
    const toNotify = approvers.filter((m) => m.role === "COMPANY_ADMIN" || m.role === "HR_MANAGER" || m.permissions?.["hr.leave.approve"]);
    for (const m of toNotify) {
      await db.insert(schema.notifications).values({
        userId: m.userId,
        companyId: ctx.activeCompanyId,
        type: "LEAVE_REQUEST",
        title: "New leave request",
        message: `${ctx.employee.firstName} ${ctx.employee.lastName} applied for ${days} day(s) of leave.`,
        link: "/hr/leave",
      });
    }
  }

  revalidatePath("/hr/leave");
}

export async function decideLeaveRequestAction(requestId: number, decision: "APPROVED" | "REJECTED") {
  const ctx = await requirePermission("hr.leave.approve");
  const request = await db.query.leaveRequests.findFirst({
    where: eq(schema.leaveRequests.id, requestId),
    with: { employee: true, leaveType: true },
  });
  if (!request || request.employee.companyId !== ctx.activeCompanyId) throw new Error("Not found");

  await db
    .update(schema.leaveRequests)
    .set({ status: decision, approvedBy: Number(ctx.user.id), approvedAt: new Date() })
    .where(eq(schema.leaveRequests.id, requestId));

  if (decision === "APPROVED") {
    const year = new Date(request.startDate).getFullYear();
    const balance = await db.query.leaveBalances.findFirst({
      where: and(
        eq(schema.leaveBalances.employeeId, request.employeeId),
        eq(schema.leaveBalances.leaveTypeId, request.leaveTypeId),
        eq(schema.leaveBalances.year, year)
      ),
    });
    if (balance) {
      await db
        .update(schema.leaveBalances)
        .set({ taken: String(Number(balance.taken) + Number(request.days)) })
        .where(eq(schema.leaveBalances.id, balance.id));
    }
  }

  if (request.employee.userId) {
    const message = `Your ${request.leaveType.name} request (${formatRange(request.startDate, request.endDate)}) was ${decision.toLowerCase()}.`;
    await db.insert(schema.notifications).values({
      userId: request.employee.userId,
      companyId: ctx.activeCompanyId!,
      type: decision === "APPROVED" ? "LEAVE_APPROVED" : "LEAVE_REJECTED",
      title: `Leave request ${decision.toLowerCase()}`,
      message,
      link: "/hr/leave",
    });
    const employeeUser = await db.query.users.findFirst({ where: eq(schema.users.id, request.employee.userId) });
    if (employeeUser) {
      await sendEmail({ to: employeeUser.email, subject: `Leave request ${decision.toLowerCase()}`, html: `<p>${message}</p>` });
    }
  }

  revalidatePath("/hr/leave");
}

export async function cancelLeaveRequestAction(requestId: number) {
  const ctx = await requireContext();
  if (!ctx.employee) throw new Error("Not found");
  const request = await db.query.leaveRequests.findFirst({ where: eq(schema.leaveRequests.id, requestId) });
  if (!request || request.employeeId !== ctx.employee.id) throw new Error("Not found");
  if (request.status !== "PENDING") throw new Error("Only pending requests can be cancelled");

  await db.update(schema.leaveRequests).set({ status: "CANCELLED" }).where(eq(schema.leaveRequests.id, requestId));
  revalidatePath("/hr/leave");
}

export async function adjustLeaveBalanceAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.employees.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };

  const employeeId = Number(formData.get("employeeId"));
  const leaveTypeId = Number(formData.get("leaveTypeId"));
  const year = Number(formData.get("year"));
  const opening = String(formData.get("opening") || "0");
  const accrued = String(formData.get("accrued") || "0");
  const adjustment = String(formData.get("adjustment") || "0");

  const existing = await db.query.leaveBalances.findFirst({
    where: and(
      eq(schema.leaveBalances.employeeId, employeeId),
      eq(schema.leaveBalances.leaveTypeId, leaveTypeId),
      eq(schema.leaveBalances.year, year)
    ),
  });

  if (existing) {
    await db.update(schema.leaveBalances).set({ opening, accrued, adjustment }).where(eq(schema.leaveBalances.id, existing.id));
  } else {
    await db.insert(schema.leaveBalances).values({ employeeId, leaveTypeId, year, opening, accrued, adjustment, taken: "0" });
  }

  revalidatePath("/hr/leave");
}

function formatRange(start: string, end: string) {
  return start === end ? start : `${start} to ${end}`;
}
