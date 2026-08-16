import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq, desc } from "drizzle-orm";
import { Card, CardHeader, CardTitle, CardContent, Table, Thead, Tbody, Tr, Th, Td, Badge, EmptyState } from "@/components/ui";
import { CsvDownloadButton } from "@/components/reports/CsvDownloadButton";
import { CustomReportBuilder } from "@/components/reports/CustomReportBuilder";
import { formatCurrency, formatDate, monthName } from "@/lib/utils";
import { Users, CalendarDays, FileWarning, HandCoins, Banknote, PiggyBank, Wand2 } from "lucide-react";
import Link from "next/link";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

export default async function ReportsPage() {
  const ctx = await requirePermission("reports.view");
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;
  const companyId = ctx.activeCompanyId;
  const year = new Date().getFullYear();

  const employees = await db.query.employees.findMany({ where: eq(schema.employees.companyId, companyId), with: { department: true } });

  const headcountByDept = new Map<string, number>();
  for (const e of employees) {
    if (e.employmentStatus !== "ACTIVE") continue;
    const dept = e.department?.name ?? "Unassigned";
    headcountByDept.set(dept, (headcountByDept.get(dept) ?? 0) + 1);
  }
  const headcountRows = Array.from(headcountByDept.entries()).map(([department, count]) => ({ department, count }));

  const leaveBalances = await db.query.leaveBalances.findMany({ where: eq(schema.leaveBalances.year, year), with: { employee: true, leaveType: true } });
  const leaveRows = leaveBalances
    .filter((b) => b.employee.companyId === companyId)
    .map((b) => ({
      employee: `${b.employee.firstName} ${b.employee.lastName}`,
      leaveType: b.leaveType.name,
      balance: (Number(b.opening) + Number(b.accrued) - Number(b.taken) + Number(b.adjustment)).toFixed(1),
    }));

  const loans = await db.query.loans.findMany({ where: eq(schema.loans.companyId, companyId), with: { employee: true, installments: true } });
  const loanRows = loans
    .filter((l) => l.status === "ACTIVE")
    .map((l) => ({
      employee: `${l.employee.firstName} ${l.employee.lastName}`,
      principal: l.principal,
      outstanding: l.installments.filter((i) => i.status === "PENDING").reduce((s, i) => s + Number(i.amount), 0).toFixed(2),
    }));

  const documents = await db.query.employeeDocuments.findMany({ with: { employee: true, documentType: true } });
  const today = new Date();
  const noticeDate = new Date();
  noticeDate.setDate(noticeDate.getDate() + (ctx.company?.documentNoticeDays ?? 30));
  const expiringDocs = documents
    .filter((d) => d.employee.companyId === companyId && d.expiryDate && new Date(d.expiryDate) <= noticeDate)
    .map((d) => ({
      employee: `${d.employee.firstName} ${d.employee.lastName}`,
      document: d.documentType.name,
      expiryDate: d.expiryDate!,
      status: new Date(d.expiryDate!) < today ? "Expired" : "Expiring soon",
    }));

  const latestRun = await db.query.payrollRuns.findFirst({
    where: eq(schema.payrollRuns.companyId, companyId),
    orderBy: [desc(schema.payrollRuns.periodYear), desc(schema.payrollRuns.periodMonth)],
  });
  const payslips = latestRun
    ? await db.query.payslips.findMany({ where: eq(schema.payslips.payrollRunId, latestRun.id), with: { employee: true } })
    : [];
  const payslipRows = payslips.map((p) => ({
    employee: `${p.employee.firstName} ${p.employee.lastName}`,
    basic: p.basicSalary,
    allowances: p.totalAllowances,
    deductions: p.totalDeductions,
    net: p.netSalary,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Reports</h1>
        <p className="text-sm text-slate-500">Prebuilt reports plus a custom report builder for anything else.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ReportCard
          icon={<Users className="h-4 w-4" />}
          title="Headcount by department"
          exportRows={headcountRows}
          exportName="headcount.csv"
        >
          <Table>
            <Thead>
              <Tr>
                <Th>Department</Th>
                <Th>Active headcount</Th>
              </Tr>
            </Thead>
            <Tbody>
              {headcountRows.map((r) => (
                <Tr key={r.department}>
                  <Td>{r.department}</Td>
                  <Td>{r.count}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </ReportCard>

        <ReportCard icon={<CalendarDays className="h-4 w-4" />} title={`Leave balances (${year})`} exportRows={leaveRows} exportName="leave-balances.csv">
          <div className="max-h-72 overflow-y-auto">
            <Table>
              <Thead>
                <Tr>
                  <Th>Employee</Th>
                  <Th>Leave type</Th>
                  <Th>Balance</Th>
                </Tr>
              </Thead>
              <Tbody>
                {leaveRows.map((r, i) => (
                  <Tr key={i}>
                    <Td>{r.employee}</Td>
                    <Td>{r.leaveType}</Td>
                    <Td>{r.balance} days</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </div>
        </ReportCard>

        <ReportCard icon={<HandCoins className="h-4 w-4" />} title="Loans outstanding" exportRows={loanRows} exportName="loans-outstanding.csv">
          {loanRows.length === 0 ? (
            <EmptyState title="No active loans" />
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Employee</Th>
                  <Th>Principal</Th>
                  <Th>Outstanding</Th>
                </Tr>
              </Thead>
              <Tbody>
                {loanRows.map((r, i) => (
                  <Tr key={i}>
                    <Td>{r.employee}</Td>
                    <Td>{formatCurrency(r.principal)}</Td>
                    <Td className="font-medium text-slate-900">{formatCurrency(r.outstanding)}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </ReportCard>

        <ReportCard icon={<FileWarning className="h-4 w-4" />} title="Documents expiring / expired" exportRows={expiringDocs} exportName="document-expiry.csv">
          {expiringDocs.length === 0 ? (
            <EmptyState title="Nothing expiring soon" />
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Employee</Th>
                  <Th>Document</Th>
                  <Th>Expiry</Th>
                  <Th>Status</Th>
                </Tr>
              </Thead>
              <Tbody>
                {expiringDocs.map((r, i) => (
                  <Tr key={i}>
                    <Td>{r.employee}</Td>
                    <Td>{r.document}</Td>
                    <Td>{formatDate(r.expiryDate)}</Td>
                    <Td>
                      <Badge variant={r.status === "Expired" ? "danger" : "warning"}>{r.status}</Badge>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </ReportCard>

        <ReportCard
          icon={<Banknote className="h-4 w-4" />}
          title={latestRun ? `Payroll register — ${monthName(latestRun.periodMonth)} ${latestRun.periodYear}` : "Payroll register"}
          exportRows={payslipRows}
          exportName="payroll-register.csv"
        >
          {!latestRun ? (
            <EmptyState title="No payroll runs yet" />
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Employee</Th>
                  <Th>Basic</Th>
                  <Th>Allowances</Th>
                  <Th>Deductions</Th>
                  <Th>Net</Th>
                </Tr>
              </Thead>
              <Tbody>
                {payslipRows.map((r, i) => (
                  <Tr key={i}>
                    <Td>{r.employee}</Td>
                    <Td>{formatCurrency(r.basic)}</Td>
                    <Td>{formatCurrency(r.allowances)}</Td>
                    <Td>{formatCurrency(r.deductions)}</Td>
                    <Td className="font-medium text-slate-900">{formatCurrency(r.net)}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </ReportCard>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <PiggyBank className="h-4 w-4" /> Gratuity liability
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-slate-500">
              Full end-of-service gratuity breakdown for every employee, calculated per UAE Labour Law.
            </p>
            <Link href="/payroll/gratuity" className="text-sm font-medium text-slate-700 underline underline-offset-2">
              Open the Gratuity report →
            </Link>
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="mb-3 flex items-center gap-1.5 text-base font-semibold text-slate-900">
          <Wand2 className="h-4 w-4" /> Custom report builder
        </h2>
        <CustomReportBuilder />
      </div>
    </div>
  );
}

function ReportCard({
  icon,
  title,
  exportRows,
  exportName,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  exportRows: Record<string, string | number | null | undefined>[];
  exportName: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          {icon} {title}
        </CardTitle>
        <CsvDownloadButton rows={exportRows} filename={exportName} />
      </CardHeader>
      <CardContent className="p-0">{children}</CardContent>
    </Card>
  );
}
