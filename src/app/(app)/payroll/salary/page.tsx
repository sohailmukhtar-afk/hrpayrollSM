import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq, and } from "drizzle-orm";
import { Card, CardContent, Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui";
import { SalaryStructureDialog } from "@/components/payroll/SalaryStructureDialog";
import { formatCurrency } from "@/lib/utils";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

export default async function SalaryStructuresPage() {
  const ctx = await requirePermission("payroll.salary.manage");
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;
  const companyId = ctx.activeCompanyId;

  const [employees, types, allComponents] = await Promise.all([
    db.query.employees.findMany({ where: and(eq(schema.employees.companyId, companyId), eq(schema.employees.employmentStatus, "ACTIVE")) }),
    db.query.allowanceDeductionTypes.findMany({ where: eq(schema.allowanceDeductionTypes.companyId, companyId) }),
    db.query.employeeSalaryComponents.findMany({ with: { type: true, employee: true } }),
  ]);

  const componentsByEmployee = new Map<number, typeof allComponents>();
  for (const c of allComponents) {
    if (c.employee.companyId !== companyId) continue;
    const list = componentsByEmployee.get(c.employeeId) ?? [];
    list.push(c);
    componentsByEmployee.set(c.employeeId, list);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Salary Structures</h1>
        <p className="text-sm text-slate-500">Basic salary plus allowances and deductions for each employee.</p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>Employee</Th>
                <Th>Basic</Th>
                <Th>Allowances</Th>
                <Th>Deductions</Th>
                <Th>Gross</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {employees.map((e) => {
                const comps = componentsByEmployee.get(e.id) ?? [];
                const totalAllow = comps.filter((c) => c.type.category === "ALLOWANCE").reduce((s, c) => s + Number(c.value), 0);
                const totalDeduct = comps.filter((c) => c.type.category === "DEDUCTION").reduce((s, c) => s + Number(c.value), 0);
                const gross = Number(e.basicSalary) + totalAllow;
                return (
                  <Tr key={e.id}>
                    <Td>
                      {e.firstName} {e.lastName}
                    </Td>
                    <Td>{formatCurrency(e.basicSalary)}</Td>
                    <Td className="text-emerald-600">+{formatCurrency(totalAllow)}</Td>
                    <Td className="text-red-500">-{formatCurrency(totalDeduct)}</Td>
                    <Td className="font-medium text-slate-900">{formatCurrency(gross)}</Td>
                    <Td>
                      <SalaryStructureDialog
                        employeeId={e.id}
                        employeeName={`${e.firstName} ${e.lastName}`}
                        basicSalary={e.basicSalary}
                        components={comps.map((c) => ({ id: c.id, typeId: c.typeId, typeName: c.type.name, category: c.type.category, value: c.value }))}
                        types={types.map((t) => ({ id: t.id, name: t.name, category: t.category }))}
                      />
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
