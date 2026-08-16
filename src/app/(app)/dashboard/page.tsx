import { requireContext } from "@/lib/session";
import { db, schema } from "@/db";
import { and, eq, gte, lte, sql, desc } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle, Badge, EmptyState } from "@/components/ui";
import Link from "next/link";
import { formatCurrency, formatDate, monthName } from "@/lib/utils";
import { can } from "@/lib/permissions";
import {
  Users,
  CalendarClock,
  FileWarning,
  Banknote,
  ArrowRight,
  CalendarDays,
  Wallet,
} from "lucide-react";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const ctx = await requireContext();

  if (!ctx.activeCompanyId) {
    if (ctx.user.isPlatformAdmin) redirect("/admin/companies");
    redirect("/no-access");
  }

  const companyId = ctx.activeCompanyId;
  const canViewHr = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.employees.view");
  const canApproveLeave = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.leave.approve");
  const canViewDocs = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.documents.view");
  const canViewPayroll = ctx.user.isPlatformAdmin || can(ctx.membership, "payroll.run.manage");
  // Documents are personal/sensitive: only those who can browse the employee
  // directory (or manage documents) see everyone's; a plain employee sees only their own.
  const canViewAllDocs =
    ctx.user.isPlatformAdmin || can(ctx.membership, "hr.employees.view") || can(ctx.membership, "hr.documents.manage");

  const [{ count: headcount } = { count: 0 }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.employees)
    .where(and(eq(schema.employees.companyId, companyId), eq(schema.employees.employmentStatus, "ACTIVE")));

  const pendingLeave = canApproveLeave
    ? await db
        .select({ count: sql<number>`count(*)::int` })
        .from(schema.leaveRequests)
        .innerJoin(schema.employees, eq(schema.leaveRequests.employeeId, schema.employees.id))
        .where(and(eq(schema.employees.companyId, companyId), eq(schema.leaveRequests.status, "PENDING")))
    : [{ count: 0 }];

  const today = new Date();
  const noticeDate = new Date(today);
  noticeDate.setDate(noticeDate.getDate() + (ctx.company?.documentNoticeDays ?? 30));

  const expiringDocs = canViewDocs
    ? await db
        .select({
          id: schema.employeeDocuments.id,
          expiryDate: schema.employeeDocuments.expiryDate,
          docName: schema.documentTypes.name,
          firstName: schema.employees.firstName,
          lastName: schema.employees.lastName,
        })
        .from(schema.employeeDocuments)
        .innerJoin(schema.employees, eq(schema.employeeDocuments.employeeId, schema.employees.id))
        .innerJoin(schema.documentTypes, eq(schema.employeeDocuments.documentTypeId, schema.documentTypes.id))
        .where(
          canViewAllDocs
            ? and(
                eq(schema.employees.companyId, companyId),
                lte(schema.employeeDocuments.expiryDate, noticeDate.toISOString().slice(0, 10))
              )
            : and(
                eq(schema.employees.companyId, companyId),
                eq(schema.employees.id, ctx.employee?.id ?? -1),
                lte(schema.employeeDocuments.expiryDate, noticeDate.toISOString().slice(0, 10))
              )
        )
        .orderBy(schema.employeeDocuments.expiryDate)
        .limit(6)
    : [];

  const now = new Date();
  const currentRun = canViewPayroll
    ? await db.query.payrollRuns.findFirst({
        where: and(
          eq(schema.payrollRuns.companyId, companyId),
          eq(schema.payrollRuns.periodMonth, now.getMonth() + 1),
          eq(schema.payrollRuns.periodYear, now.getFullYear())
        ),
      })
    : null;

  // Personal widgets
  let myBalance: { annual: number; sick: number } | null = null;
  let myUpcomingLeave: { startDate: string; endDate: string; status: string }[] = [];
  if (ctx.employee) {
    const balances = await db.query.leaveBalances.findMany({
      where: and(eq(schema.leaveBalances.employeeId, ctx.employee.id), eq(schema.leaveBalances.year, now.getFullYear())),
      with: { leaveType: true },
    });
    const annual = balances.find((b) => b.leaveType.code === "ANNUAL");
    const sick = balances.find((b) => b.leaveType.code === "SICK");
    myBalance = {
      annual: annual ? Number(annual.opening) + Number(annual.accrued) - Number(annual.taken) + Number(annual.adjustment) : 0,
      sick: sick ? Number(sick.opening) + Number(sick.accrued) - Number(sick.taken) + Number(sick.adjustment) : 0,
    };
    myUpcomingLeave = await db.query.leaveRequests.findMany({
      where: eq(schema.leaveRequests.employeeId, ctx.employee.id),
      orderBy: desc(schema.leaveRequests.appliedAt),
      limit: 3,
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Welcome back, {ctx.user.name?.split(" ")[0] ?? "there"} 👋
        </h1>
        <p className="text-sm text-slate-500">{ctx.company?.name} — here&apos;s what&apos;s happening today.</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {canViewHr && (
          <StatCard icon={<Users className="h-5 w-5" />} label="Active employees" value={String(headcount)} href="/hr/employees" />
        )}
        {canApproveLeave && (
          <StatCard
            icon={<CalendarClock className="h-5 w-5" />}
            label="Pending leave requests"
            value={String(pendingLeave[0]?.count ?? 0)}
            href="/hr/leave"
            tone={pendingLeave[0]?.count ? "warning" : "default"}
          />
        )}
        {canViewDocs && (
          <StatCard
            icon={<FileWarning className="h-5 w-5" />}
            label={canViewAllDocs ? "Documents expiring soon" : "My documents expiring soon"}
            value={String(expiringDocs.length)}
            href="/hr/documents"
            tone={expiringDocs.length ? "danger" : "default"}
          />
        )}
        {canViewPayroll && (
          <StatCard
            icon={<Banknote className="h-5 w-5" />}
            label={`Payroll — ${monthName(now.getMonth() + 1)}`}
            value={currentRun ? currentRun.status : "Not started"}
            href="/payroll/run"
            tone={currentRun?.status === "PROCESSED" || currentRun?.status === "PAID" ? "success" : "default"}
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {canViewDocs && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>{canViewAllDocs ? "Documents expiring soon" : "My documents expiring soon"}</CardTitle>
              <Link href="/hr/documents" className="text-xs font-medium text-slate-500 hover:text-slate-800 flex items-center gap-1">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {expiringDocs.length === 0 ? (
                <EmptyState title="No documents expiring soon" icon={<FileWarning className="h-8 w-8" />} />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {expiringDocs.map((d) => {
                    const isExpired = new Date(d.expiryDate!) < today;
                    return (
                      <li key={d.id} className="flex items-center justify-between px-5 py-3">
                        <div>
                          <p className="text-sm font-medium text-slate-800">
                            {d.firstName} {d.lastName}
                          </p>
                          <p className="text-xs text-slate-500">{d.docName}</p>
                        </div>
                        <Badge variant={isExpired ? "danger" : "warning"}>
                          {isExpired ? "Expired" : `Expires ${formatDate(d.expiryDate)}`}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        )}

        {ctx.employee && myBalance && (
          <Card>
            <CardHeader>
              <CardTitle>My leave balance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <CalendarDays className="h-4 w-4 text-slate-400" /> Annual
                </div>
                <span className="text-sm font-semibold text-slate-900">{myBalance.annual.toFixed(1)} days</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Wallet className="h-4 w-4 text-slate-400" /> Sick
                </div>
                <span className="text-sm font-semibold text-slate-900">{myBalance.sick.toFixed(1)} days</span>
              </div>
              <Link
                href="/hr/leave"
                className="mt-2 flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
              >
                Apply for leave
              </Link>
            </CardContent>
          </Card>
        )}
      </div>

      {!canViewHr && !ctx.employee && (
        <EmptyState
          title="Nothing to show yet"
          description="Your account doesn't have any modules enabled. Contact your administrator."
        />
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  href,
  tone = "default",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  href: string;
  tone?: "default" | "success" | "warning" | "danger";
}) {
  const toneClasses: Record<string, string> = {
    default: "bg-slate-100 text-slate-600",
    success: "bg-emerald-100 text-emerald-600",
    warning: "bg-amber-100 text-amber-600",
    danger: "bg-red-100 text-red-600",
  };
  return (
    <Link href={href}>
      <Card className="transition hover:shadow-md">
        <CardContent className="flex items-center gap-3">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${toneClasses[tone]}`}>{icon}</div>
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-slate-900">{value}</p>
            <p className="truncate text-xs text-slate-500">{label}</p>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
