import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq, and, ne } from "drizzle-orm";
import { notFound } from "next/navigation";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Avatar,
  AvatarFallback,
  Input,
  Label,
  Select,
  Textarea,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
} from "@/components/ui";
import { FormDialog } from "@/components/forms/FormDialog";
import {
  updateEmployeeProfileAction,
  recordPositionChangeAction,
  updateEmploymentStatusAction,
} from "@/actions/employee-actions";
import { can } from "@/lib/permissions";
import { formatCurrency, formatDate, initials } from "@/lib/utils";
import { Pencil, TrendingUp, Mail, Phone, Landmark, FileWarning, CalendarDays, Plane } from "lucide-react";
import Link from "next/link";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

const STATUS_VARIANT: Record<string, "success" | "warning" | "danger" | "default"> = {
  ACTIVE: "success",
  ON_LEAVE: "warning",
  SUSPENDED: "warning",
  TERMINATED: "danger",
  RESIGNED: "danger",
};

export default async function EmployeeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const employeeId = Number(id);
  const ctx = await requirePermission("hr.employees.view");
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;
  const canManage = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.employees.manage");

  const employee = await db.query.employees.findFirst({
    where: eq(schema.employees.id, employeeId),
    with: { department: true, position: true, workplace: true, manager: true },
  });
  if (!employee || employee.companyId !== ctx.activeCompanyId) notFound();

  const [departments, positions, workplaces, history, potentialManagers, documents, leaveRequests, travelRecords] = await Promise.all([
    db.query.departments.findMany({ where: eq(schema.departments.companyId, ctx.activeCompanyId) }),
    db.query.positions.findMany({ where: eq(schema.positions.companyId, ctx.activeCompanyId) }),
    db.query.workplaces.findMany({ where: eq(schema.workplaces.companyId, ctx.activeCompanyId) }),
    db.query.employeePositionHistory.findMany({
      where: eq(schema.employeePositionHistory.employeeId, employeeId),
      with: { department: true, position: true },
      orderBy: (h, { desc }) => [desc(h.effectiveDate)],
    }),
    db.query.employees.findMany({ where: and(eq(schema.employees.companyId, ctx.activeCompanyId), ne(schema.employees.id, employeeId)) }),
    db.query.employeeDocuments.findMany({ where: eq(schema.employeeDocuments.employeeId, employeeId), with: { documentType: true } }),
    db.query.leaveRequests.findMany({ where: eq(schema.leaveRequests.employeeId, employeeId), with: { leaveType: true }, orderBy: (l, { desc }) => [desc(l.appliedAt)], limit: 5 }),
    db.query.travelRecords.findMany({ where: eq(schema.travelRecords.employeeId, employeeId), orderBy: (t, { desc }) => [desc(t.travelDate)], limit: 5 }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar className="h-14 w-14">
            <AvatarFallback className="text-lg">{initials(`${employee.firstName} ${employee.lastName}`)}</AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              {employee.firstName} {employee.lastName}
            </h1>
            <p className="text-sm text-slate-500">
              {employee.employeeCode} · {employee.position?.title ?? "No position"} · {employee.department?.name ?? "No department"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={STATUS_VARIANT[employee.employmentStatus]}>{employee.employmentStatus.replace("_", " ")}</Badge>
          {canManage && employee.employmentStatus === "ACTIVE" && (
            <form
              action={async (fd: FormData) => {
                "use server";
                await updateEmploymentStatusAction(employeeId, "TERMINATED", String(fd.get("exitDate") || undefined));
              }}
            >
              <Input type="hidden" name="exitDate" value={new Date().toISOString().slice(0, 10)} />
              <Button type="submit" variant="danger" size="sm">
                Mark as terminated
              </Button>
            </form>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Overview</CardTitle>
            {canManage && (
              <FormDialog
                trigger={
                  <Button variant="outline" size="sm">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Button>
                }
                title="Edit employee profile"
                action={updateEmployeeProfileAction.bind(null, employeeId)}
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="firstName">First name</Label>
                    <Input id="firstName" name="firstName" defaultValue={employee.firstName} required />
                  </div>
                  <div>
                    <Label htmlFor="lastName">Last name</Label>
                    <Input id="lastName" name="lastName" defaultValue={employee.lastName} required />
                  </div>
                  <div>
                    <Label htmlFor="gender">Gender</Label>
                    <Select id="gender" name="gender" defaultValue={employee.gender ?? "MALE"}>
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="OTHER">Other</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="dob">Date of birth</Label>
                    <Input id="dob" name="dob" type="date" defaultValue={employee.dob ?? ""} />
                  </div>
                  <div>
                    <Label htmlFor="nationality">Nationality</Label>
                    <Input id="nationality" name="nationality" defaultValue={employee.nationality ?? ""} />
                  </div>
                  <div>
                    <Label htmlFor="maritalStatus">Marital status</Label>
                    <Input id="maritalStatus" name="maritalStatus" defaultValue={employee.maritalStatus ?? ""} />
                  </div>
                  <div>
                    <Label htmlFor="personalEmail">Personal email</Label>
                    <Input id="personalEmail" name="personalEmail" type="email" defaultValue={employee.personalEmail ?? ""} />
                  </div>
                  <div>
                    <Label htmlFor="phone">Phone</Label>
                    <Input id="phone" name="phone" defaultValue={employee.phone ?? ""} />
                  </div>
                  <div>
                    <Label htmlFor="emergencyContactName">Emergency contact name</Label>
                    <Input id="emergencyContactName" name="emergencyContactName" defaultValue={employee.emergencyContactName ?? ""} />
                  </div>
                  <div>
                    <Label htmlFor="emergencyContactPhone">Emergency contact phone</Label>
                    <Input id="emergencyContactPhone" name="emergencyContactPhone" defaultValue={employee.emergencyContactPhone ?? ""} />
                  </div>
                  <div>
                    <Label htmlFor="workplaceId">Workplace</Label>
                    <Select id="workplaceId" name="workplaceId" defaultValue={employee.workplaceId ?? ""}>
                      <option value="">—</option>
                      {workplaces.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="managerId">Reports to</Label>
                    <Select id="managerId" name="managerId" defaultValue={employee.managerId ?? ""}>
                      <option value="">—</option>
                      {potentialManagers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.firstName} {m.lastName}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="contractType">Contract type</Label>
                    <Select id="contractType" name="contractType" defaultValue={employee.contractType}>
                      <option value="LIMITED">Limited (fixed-term)</option>
                      <option value="UNLIMITED">Unlimited</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="bankName">Bank name</Label>
                    <Input id="bankName" name="bankName" defaultValue={employee.bankName ?? ""} />
                  </div>
                  <div>
                    <Label htmlFor="bankAccountNo">Bank account no.</Label>
                    <Input id="bankAccountNo" name="bankAccountNo" defaultValue={employee.bankAccountNo ?? ""} />
                  </div>
                  <div className="col-span-2">
                    <Label htmlFor="iban">IBAN</Label>
                    <Input id="iban" name="iban" defaultValue={employee.iban ?? ""} />
                  </div>
                </div>
              </FormDialog>
            )}
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
              <Info label="Joining date" value={formatDate(employee.joiningDate)} />
              <Info label="Contract type" value={employee.contractType === "LIMITED" ? "Limited" : "Unlimited"} />
              <Info label="Date of birth" value={formatDate(employee.dob)} />
              <Info label="Gender" value={employee.gender ?? "—"} />
              <Info label="Nationality" value={employee.nationality ?? "—"} />
              <Info label="Marital status" value={employee.maritalStatus ?? "—"} />
              <Info label="Phone" value={employee.phone ?? "—"} icon={<Phone className="h-3.5 w-3.5" />} />
              <Info label="Personal email" value={employee.personalEmail ?? "—"} icon={<Mail className="h-3.5 w-3.5" />} />
              <Info label="Reports to" value={employee.manager ? `${employee.manager.firstName} ${employee.manager.lastName}` : "—"} />
              <Info label="Workplace" value={employee.workplace?.name ?? "—"} />
              <Info label="Bank" value={employee.bankName ?? "—"} icon={<Landmark className="h-3.5 w-3.5" />} />
              <Info label="IBAN" value={employee.iban ?? "—"} />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Current package</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Basic salary</span>
              <span className="text-lg font-semibold text-slate-900">{formatCurrency(employee.basicSalary)}</span>
            </div>
            <Link href="/payroll/salary" className="block text-xs font-medium text-slate-500 hover:text-slate-800">
              View full salary structure →
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Position &amp; salary history</CardTitle>
          {canManage && (
            <FormDialog
              trigger={
                <Button variant="outline" size="sm">
                  <TrendingUp className="h-3.5 w-3.5" /> Record promotion / increment
                </Button>
              }
              title="Record a position or salary change"
              description="This creates a dated history entry and updates the employee's current record."
              action={recordPositionChangeAction.bind(null, employeeId)}
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="effectiveDate">Effective date</Label>
                  <Input id="effectiveDate" name="effectiveDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
                </div>
                <div>
                  <Label htmlFor="reason">Reason</Label>
                  <Select id="reason" name="reason" defaultValue="INCREMENT">
                    <option value="INCREMENT">Increment</option>
                    <option value="PROMOTION">Promotion</option>
                    <option value="TRANSFER">Transfer</option>
                    <option value="DEMOTION">Demotion</option>
                    <option value="CORRECTION">Correction</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="departmentId">Department</Label>
                  <Select id="departmentId" name="departmentId" defaultValue={employee.departmentId ?? ""}>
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
                  <Select id="positionId" name="positionId" defaultValue={employee.positionId ?? ""}>
                    <option value="">—</option>
                    {positions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="col-span-2">
                  <Label htmlFor="basicSalary">New basic salary (AED)</Label>
                  <Input id="basicSalary" name="basicSalary" type="number" step="0.01" required defaultValue={employee.basicSalary} />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea id="notes" name="notes" rows={2} />
                </div>
              </div>
            </FormDialog>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>Effective date</Th>
                <Th>Reason</Th>
                <Th>Department</Th>
                <Th>Position</Th>
                <Th>Basic salary</Th>
                <Th>Notes</Th>
              </Tr>
            </Thead>
            <Tbody>
              {history.map((h) => (
                <Tr key={h.id}>
                  <Td>{formatDate(h.effectiveDate)}</Td>
                  <Td>
                    <Badge variant={h.reason === "PROMOTION" ? "purple" : h.reason === "INCREMENT" ? "success" : "default"}>
                      {h.reason}
                    </Badge>
                  </Td>
                  <Td>{h.department?.name ?? "—"}</Td>
                  <Td>{h.position?.title ?? "—"}</Td>
                  <Td>{formatCurrency(h.basicSalary)}</Td>
                  <Td className="max-w-xs truncate">{h.notes}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <QuickLinkCard icon={<FileWarning className="h-4 w-4" />} title="Documents" href="/hr/documents">
          {documents.length === 0 ? (
            <p className="text-sm text-slate-400">No documents on file.</p>
          ) : (
            documents.map((d) => (
              <div key={d.id} className="flex items-center justify-between text-sm">
                <span className="text-slate-600">{d.documentType.name}</span>
                <span className="text-xs text-slate-400">{formatDate(d.expiryDate)}</span>
              </div>
            ))
          )}
        </QuickLinkCard>
        <QuickLinkCard icon={<CalendarDays className="h-4 w-4" />} title="Recent leave" href="/hr/leave">
          {leaveRequests.length === 0 ? (
            <p className="text-sm text-slate-400">No leave requests yet.</p>
          ) : (
            leaveRequests.map((l) => (
              <div key={l.id} className="flex items-center justify-between text-sm">
                <span className="text-slate-600">{l.leaveType.name}</span>
                <Badge variant={l.status === "APPROVED" ? "success" : l.status === "PENDING" ? "warning" : "danger"}>{l.status}</Badge>
              </div>
            ))
          )}
        </QuickLinkCard>
        <QuickLinkCard icon={<Plane className="h-4 w-4" />} title="Travel history" href="/hr/travel">
          {travelRecords.length === 0 ? (
            <p className="text-sm text-slate-400">No travel records yet.</p>
          ) : (
            travelRecords.map((t) => (
              <div key={t.id} className="flex items-center justify-between text-sm">
                <span className="text-slate-600">{t.destination}</span>
                <span className="text-xs text-slate-400">{formatCurrency(t.ticketCost)}</span>
              </div>
            ))
          )}
        </QuickLinkCard>
      </div>
    </div>
  );
}

function Info({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div>
      <dt className="flex items-center gap-1 text-xs text-slate-400">
        {icon} {label}
      </dt>
      <dd className="mt-0.5 font-medium text-slate-700">{value}</dd>
    </div>
  );
}

function QuickLinkCard({ icon, title, href, children }: { icon: React.ReactNode; title: string; href: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          {icon} {title}
        </CardTitle>
        <Link href={href} className="text-xs font-medium text-slate-500 hover:text-slate-800">
          View all
        </Link>
      </CardHeader>
      <CardContent className="space-y-2">{children}</CardContent>
    </Card>
  );
}
