import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { Button, Input, Label, Select, Card, CardContent } from "@/components/ui";
import { FormDialog } from "@/components/forms/FormDialog";
import { OrgStructureDialog } from "@/components/hr/OrgStructureDialog";
import { EmployeeTable, type EmployeeRow } from "@/components/hr/EmployeeTable";
import { createEmployeeAction } from "@/actions/employee-actions";
import { can } from "@/lib/permissions";
import { Plus } from "lucide-react";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

export default async function EmployeesPage() {
  const ctx = await requirePermission("hr.employees.view");
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;
  const companyId = ctx.activeCompanyId;
  const canManage = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.employees.manage");

  const [employees, departments, positions, workplaces] = await Promise.all([
    db.query.employees.findMany({
      where: eq(schema.employees.companyId, companyId),
      with: { department: true, position: true, workplace: true },
      orderBy: (e, { asc }) => [asc(e.employeeCode)],
    }),
    db.query.departments.findMany({ where: eq(schema.departments.companyId, companyId) }),
    db.query.positions.findMany({ where: eq(schema.positions.companyId, companyId) }),
    db.query.workplaces.findMany({ where: eq(schema.workplaces.companyId, companyId) }),
  ]);

  const rows: EmployeeRow[] = employees.map((e) => ({
    id: e.id,
    employeeCode: e.employeeCode,
    firstName: e.firstName,
    lastName: e.lastName,
    department: e.department?.name ?? null,
    position: e.position?.title ?? null,
    workplace: e.workplace?.name ?? null,
    employmentStatus: e.employmentStatus,
    basicSalary: e.basicSalary,
    joiningDate: e.joiningDate,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Employees</h1>
          <p className="text-sm text-slate-500">{employees.length} employees at {ctx.company?.name}</p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <OrgStructureDialog departments={departments} positions={positions} workplaces={workplaces} />
            <FormDialog
              trigger={
                <Button>
                  <Plus className="h-4 w-4" /> Add employee
                </Button>
              }
              title="Add a new employee"
              action={createEmployeeAction}
              submitLabel="Add employee"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="employeeCode">Employee code</Label>
                  <Input id="employeeCode" name="employeeCode" required placeholder="FAL-0011" />
                </div>
                <div>
                  <Label htmlFor="joiningDate">Joining date</Label>
                  <Input id="joiningDate" name="joiningDate" type="date" required />
                </div>
                <div>
                  <Label htmlFor="firstName">First name</Label>
                  <Input id="firstName" name="firstName" required />
                </div>
                <div>
                  <Label htmlFor="lastName">Last name</Label>
                  <Input id="lastName" name="lastName" required />
                </div>
                <div>
                  <Label htmlFor="gender">Gender</Label>
                  <Select id="gender" name="gender" defaultValue="MALE">
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="dob">Date of birth</Label>
                  <Input id="dob" name="dob" type="date" />
                </div>
                <div>
                  <Label htmlFor="nationality">Nationality</Label>
                  <Input id="nationality" name="nationality" />
                </div>
                <div>
                  <Label htmlFor="contractType">Contract type</Label>
                  <Select id="contractType" name="contractType" defaultValue="LIMITED">
                    <option value="LIMITED">Limited (fixed-term)</option>
                    <option value="UNLIMITED">Unlimited</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="departmentId">Department</Label>
                  <Select id="departmentId" name="departmentId" defaultValue="">
                    <option value="">—</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="positionId">Position</Label>
                  <Select id="positionId" name="positionId" defaultValue="">
                    <option value="">—</option>
                    {positions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="workplaceId">Workplace</Label>
                  <Select id="workplaceId" name="workplaceId" defaultValue="">
                    <option value="">—</option>
                    {workplaces.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="basicSalary">Basic salary (AED)</Label>
                  <Input id="basicSalary" name="basicSalary" type="number" step="0.01" required />
                </div>
                <div>
                  <Label htmlFor="phone">Phone</Label>
                  <Input id="phone" name="phone" />
                </div>
                <div>
                  <Label htmlFor="personalEmail">Personal email</Label>
                  <Input id="personalEmail" name="personalEmail" type="email" />
                </div>
                <div>
                  <Label htmlFor="bankName">Bank name</Label>
                  <Input id="bankName" name="bankName" />
                </div>
                <div>
                  <Label htmlFor="bankAccountNo">Bank account no.</Label>
                  <Input id="bankAccountNo" name="bankAccountNo" />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="iban">IBAN</Label>
                  <Input id="iban" name="iban" />
                </div>
              </div>
            </FormDialog>
          </div>
        )}
      </div>

      <Card>
        <CardContent>
          <EmployeeTable employees={rows} />
        </CardContent>
      </Card>
    </div>
  );
}
