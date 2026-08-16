import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { Card, CardHeader, CardTitle, CardContent, Badge, Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui";
import { calculateGratuity } from "@/lib/gratuity";
import { formatCurrency, formatDate } from "@/lib/utils";
import { PiggyBank, Info } from "lucide-react";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

export default async function GratuityPage() {
  const ctx = await requirePermission("payroll.gratuity.view");
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;

  const employees = await db.query.employees.findMany({ where: eq(schema.employees.companyId, ctx.activeCompanyId) });

  const rows = employees.map((e) => {
    const end = e.exitDate ? new Date(e.exitDate) : new Date();
    const result = calculateGratuity(Number(e.basicSalary), new Date(e.joiningDate), end);
    return { employee: e, ...result };
  });

  const totalLiability = rows.reduce((s, r) => s + r.cappedGratuity, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Gratuity</h1>
        <p className="text-sm text-slate-500">End-of-service gratuity as per UAE Labour Law (Federal Decree-Law No. 33 of 2021).</p>
      </div>

      <Card className="border-blue-100 bg-blue-50/60">
        <CardContent className="flex gap-3 py-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
          <p className="text-sm text-blue-800">
            Calculated on last drawn <strong>basic salary</strong> only, 21 days' pay per year for the first 5 years and 30
            days' pay per year thereafter, capped at 2 years' total basic salary. Minimum 1 year of service required.
            Figures are estimates for planning — confirm exact entitlements (including any Article 44 exceptions) with the
            official MOHRE calculator or legal counsel before final settlement.
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-slate-500">Total estimated liability</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">{formatCurrency(totalLiability)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-slate-500">Eligible employees</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">{rows.filter((r) => r.eligible).length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-slate-500">Total employees</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">{rows.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            <PiggyBank className="h-4 w-4" /> Employee breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>Employee</Th>
                <Th>Joining date</Th>
                <Th>Service</Th>
                <Th>Basic salary</Th>
                <Th>Gratuity days</Th>
                <Th>Estimated gratuity</Th>
                <Th>Status</Th>
              </Tr>
            </Thead>
            <Tbody>
              {rows.map((r) => (
                <Tr key={r.employee.id}>
                  <Td>
                    {r.employee.firstName} {r.employee.lastName}
                  </Td>
                  <Td>{formatDate(r.employee.joiningDate)}</Td>
                  <Td>{r.serviceYears.toFixed(1)} yrs</Td>
                  <Td>{formatCurrency(r.employee.basicSalary)}</Td>
                  <Td>{r.gratuityDays.toFixed(1)}</Td>
                  <Td className="font-medium text-slate-900">{formatCurrency(r.cappedGratuity)}</Td>
                  <Td>
                    {!r.eligible ? (
                      <Badge>Not yet eligible</Badge>
                    ) : r.capped ? (
                      <Badge variant="warning">Capped</Badge>
                    ) : (
                      <Badge variant="success">Eligible</Badge>
                    )}
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
