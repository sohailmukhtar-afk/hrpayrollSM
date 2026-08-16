"use server";

import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { requirePermission } from "@/lib/session";
import type { ReportEntity } from "@/lib/report-fields";

export async function runCustomReportAction(entity: ReportEntity, columns: string[]): Promise<Record<string, string | number>[]> {
  const ctx = await requirePermission("reports.view");
  if (!ctx.activeCompanyId) return [];
  const companyId = ctx.activeCompanyId;

  let rows: Record<string, string | number>[] = [];

  if (entity === "employees") {
    const data = await db.query.employees.findMany({ where: eq(schema.employees.companyId, companyId), with: { department: true, position: true } });
    rows = data.map((e) => ({
      employeeCode: e.employeeCode,
      firstName: e.firstName,
      lastName: e.lastName,
      department: e.department?.name ?? "",
      position: e.position?.title ?? "",
      employmentStatus: e.employmentStatus,
      joiningDate: e.joiningDate,
      basicSalary: e.basicSalary,
      nationality: e.nationality ?? "",
    }));
  } else if (entity === "leaveRequests") {
    const data = await db.query.leaveRequests.findMany({ with: { employee: true, leaveType: true } });
    rows = data
      .filter((r) => r.employee.companyId === companyId)
      .map((r) => ({
        employeeName: `${r.employee.firstName} ${r.employee.lastName}`,
        leaveType: r.leaveType.name,
        startDate: r.startDate,
        endDate: r.endDate,
        days: r.days,
        status: r.status,
      }));
  } else if (entity === "documents") {
    const data = await db.query.employeeDocuments.findMany({ with: { employee: true, documentType: true } });
    rows = data
      .filter((d) => d.employee.companyId === companyId)
      .map((d) => ({
        employeeName: `${d.employee.firstName} ${d.employee.lastName}`,
        documentType: d.documentType.name,
        documentNumber: d.documentNumber ?? "",
        issueDate: d.issueDate ?? "",
        expiryDate: d.expiryDate ?? "",
      }));
  } else if (entity === "loans") {
    const data = await db.query.loans.findMany({ where: eq(schema.loans.companyId, companyId), with: { employee: true } });
    rows = data.map((l) => ({
      employeeName: `${l.employee.firstName} ${l.employee.lastName}`,
      principal: l.principal,
      monthlyInstallment: l.monthlyInstallment,
      tenorMonths: l.tenorMonths,
      status: l.status,
    }));
  } else if (entity === "payslips") {
    const data = await db.query.payslips.findMany({ with: { employee: true, payrollRun: true } });
    rows = data
      .filter((p) => p.employee.companyId === companyId)
      .map((p) => ({
        employeeName: `${p.employee.firstName} ${p.employee.lastName}`,
        period: `${p.payrollRun.periodMonth}/${p.payrollRun.periodYear}`,
        basicSalary: p.basicSalary,
        totalAllowances: p.totalAllowances,
        totalDeductions: p.totalDeductions,
        netSalary: p.netSalary,
      }));
  }

  if (columns.length === 0) return rows;
  return rows.map((r) => Object.fromEntries(columns.map((c) => [c, r[c] ?? ""])));
}
