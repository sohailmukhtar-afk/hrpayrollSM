import { requireContext } from "@/lib/session";
import { db, schema } from "@/db";
import { and, eq, desc } from "drizzle-orm";
import { can } from "@/lib/permissions";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  Input,
  Label,
  Select,
  Textarea,
  Checkbox,
  Badge,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  EmptyState,
} from "@/components/ui";
import { FormDialog } from "@/components/forms/FormDialog";
import {
  applyLeaveAction,
  createLeaveTypeAction,
  decideLeaveRequestAction,
  cancelLeaveRequestAction,
  adjustLeaveBalanceAction,
} from "@/actions/leave-actions";
import { formatDate } from "@/lib/utils";
import { CalendarDays, Plus, Check, X, SlidersHorizontal } from "lucide-react";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

export default async function LeavePage() {
  const ctx = await requireContext();
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;
  const companyId = ctx.activeCompanyId;
  const canApprove = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.leave.approve");
  const canManageTypes = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.employees.manage");
  const year = new Date().getFullYear();

  const leaveTypes = await db.query.leaveTypes.findMany({ where: eq(schema.leaveTypes.companyId, companyId) });

  let myBalances: { name: string; code: string; balance: number; paid: boolean }[] = [];
  let myRequests: (typeof schema.leaveRequests.$inferSelect & { leaveType: typeof schema.leaveTypes.$inferSelect })[] = [];
  if (ctx.employee) {
    const balances = await db.query.leaveBalances.findMany({
      where: and(eq(schema.leaveBalances.employeeId, ctx.employee.id), eq(schema.leaveBalances.year, year)),
      with: { leaveType: true },
    });
    myBalances = balances.map((b) => ({
      name: b.leaveType.name,
      code: b.leaveType.code,
      balance: Number(b.opening) + Number(b.accrued) - Number(b.taken) + Number(b.adjustment),
      paid: b.leaveType.paid,
    }));
    myRequests = await db.query.leaveRequests.findMany({
      where: eq(schema.leaveRequests.employeeId, ctx.employee.id),
      with: { leaveType: true },
      orderBy: desc(schema.leaveRequests.appliedAt),
    });
  }

  let companyRequests: (typeof schema.leaveRequests.$inferSelect & {
    leaveType: typeof schema.leaveTypes.$inferSelect;
    employee: typeof schema.employees.$inferSelect;
  })[] = [];
  if (canApprove) {
    const all = await db.query.leaveRequests.findMany({
      with: { leaveType: true, employee: true },
      orderBy: desc(schema.leaveRequests.appliedAt),
    });
    companyRequests = all.filter((r) => r.employee.companyId === companyId);
  }

  let allEmployees: (typeof schema.employees.$inferSelect)[] = [];
  if (canManageTypes) {
    allEmployees = await db.query.employees.findMany({ where: eq(schema.employees.companyId, companyId) });
  }

  const pending = companyRequests.filter((r) => r.status === "PENDING");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Leave</h1>
          <p className="text-sm text-slate-500">Apply for leave and track balances.</p>
        </div>
        <div className="flex gap-2">
          {canManageTypes && (
            <FormDialog
              trigger={
                <Button variant="secondary">
                  <SlidersHorizontal className="h-4 w-4" /> Leave types
                </Button>
              }
              title="Add a leave type"
              action={createLeaveTypeAction}
              submitLabel="Add leave type"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="name">Name</Label>
                  <Input id="name" name="name" required placeholder="Annual Leave" />
                </div>
                <div>
                  <Label htmlFor="code">Code</Label>
                  <Input id="code" name="code" required placeholder="ANNUAL" />
                </div>
                <div>
                  <Label htmlFor="accrualType">Accrual</Label>
                  <Select id="accrualType" name="accrualType" defaultValue="FIXED_ANNUAL">
                    <option value="FIXED_ANNUAL">Fixed annual allowance</option>
                    <option value="MONTHLY_ACCRUAL">Monthly accrual</option>
                    <option value="UNPAID">Unpaid</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="defaultDaysPerYear">Days per year</Label>
                  <Input id="defaultDaysPerYear" name="defaultDaysPerYear" type="number" defaultValue={0} />
                </div>
                <div>
                  <Label htmlFor="maxCarryForward">Max carry forward</Label>
                  <Input id="maxCarryForward" name="maxCarryForward" type="number" defaultValue={0} />
                </div>
                <div className="flex items-end gap-4 pb-2">
                  <label className="flex items-center gap-1.5 text-sm text-slate-600">
                    <Checkbox name="carryForwardAllowed" /> Carry forward allowed
                  </label>
                  <label className="flex items-center gap-1.5 text-sm text-slate-600">
                    <Checkbox name="paid" defaultChecked /> Paid
                  </label>
                </div>
              </div>
            </FormDialog>
          )}
          {canManageTypes && (
            <FormDialog
              trigger={<Button variant="secondary">Adjust balance</Button>}
              title="Adjust an employee's leave balance"
              action={adjustLeaveBalanceAction}
              submitLabel="Save"
            >
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <Label htmlFor="employeeId">Employee</Label>
                  <Select id="employeeId" name="employeeId" required defaultValue="">
                    <option value="" disabled>
                      Select employee
                    </option>
                    {allEmployees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.firstName} {e.lastName}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="col-span-2">
                  <Label htmlFor="leaveTypeId">Leave type</Label>
                  <Select id="leaveTypeId" name="leaveTypeId" required defaultValue="">
                    <option value="" disabled>
                      Select leave type
                    </option>
                    {leaveTypes.map((lt) => (
                      <option key={lt.id} value={lt.id}>
                        {lt.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="year">Year</Label>
                  <Input id="year" name="year" type="number" defaultValue={year} required />
                </div>
                <div>
                  <Label htmlFor="opening">Opening balance</Label>
                  <Input id="opening" name="opening" type="number" step="0.5" defaultValue={0} />
                </div>
                <div>
                  <Label htmlFor="accrued">Accrued this year</Label>
                  <Input id="accrued" name="accrued" type="number" step="0.5" defaultValue={0} />
                </div>
                <div>
                  <Label htmlFor="adjustment">Manual adjustment (+/-)</Label>
                  <Input id="adjustment" name="adjustment" type="number" step="0.5" defaultValue={0} />
                </div>
              </div>
            </FormDialog>
          )}
          {ctx.employee && (
            <FormDialog
              trigger={
                <Button>
                  <Plus className="h-4 w-4" /> Apply for leave
                </Button>
              }
              title="Apply for leave"
              action={applyLeaveAction}
              submitLabel="Submit request"
            >
              <div className="space-y-3">
                <div>
                  <Label htmlFor="leaveTypeId">Leave type</Label>
                  <Select id="leaveTypeId" name="leaveTypeId" required defaultValue="">
                    <option value="" disabled>
                      Select leave type
                    </option>
                    {leaveTypes.map((lt) => (
                      <option key={lt.id} value={lt.id}>
                        {lt.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="startDate">Start date</Label>
                    <Input id="startDate" name="startDate" type="date" required />
                  </div>
                  <div>
                    <Label htmlFor="endDate">End date</Label>
                    <Input id="endDate" name="endDate" type="date" required />
                  </div>
                </div>
                <div>
                  <Label htmlFor="reason">Reason</Label>
                  <Textarea id="reason" name="reason" rows={3} />
                </div>
              </div>
            </FormDialog>
          )}
        </div>
      </div>

      {ctx.employee && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {myBalances.map((b) => (
            <Card key={b.code}>
              <CardContent className="py-4">
                <p className="text-xs text-slate-500">{b.name}</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">{b.balance.toFixed(1)}</p>
                <p className="text-xs text-slate-400">days available</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {canApprove && (
        <Card>
          <CardHeader>
            <CardTitle>Pending approvals {pending.length > 0 && <Badge variant="warning">{pending.length}</Badge>}</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {pending.length === 0 ? (
              <EmptyState title="No pending requests" icon={<CalendarDays className="h-8 w-8" />} />
            ) : (
              <Table>
                <Thead>
                  <Tr>
                    <Th>Employee</Th>
                    <Th>Type</Th>
                    <Th>Dates</Th>
                    <Th>Days</Th>
                    <Th>Reason</Th>
                    <Th></Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {pending.map((r) => (
                    <Tr key={r.id}>
                      <Td>
                        {r.employee.firstName} {r.employee.lastName}
                      </Td>
                      <Td>{r.leaveType.name}</Td>
                      <Td>
                        {formatDate(r.startDate)} – {formatDate(r.endDate)}
                      </Td>
                      <Td>{r.days}</Td>
                      <Td className="max-w-[200px] truncate">{r.reason || "—"}</Td>
                      <Td>
                        <div className="flex gap-1">
                          <form action={decideLeaveRequestAction.bind(null, r.id, "APPROVED")}>
                            <Button type="submit" size="sm" variant="secondary">
                              <Check className="h-3.5 w-3.5 text-emerald-600" /> Approve
                            </Button>
                          </form>
                          <form action={decideLeaveRequestAction.bind(null, r.id, "REJECTED")}>
                            <Button type="submit" size="sm" variant="ghost">
                              <X className="h-3.5 w-3.5 text-red-500" /> Reject
                            </Button>
                          </form>
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{canApprove ? "All leave requests" : "My leave requests"}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {(canApprove ? companyRequests : myRequests).length === 0 ? (
            <EmptyState title="No leave requests yet" icon={<CalendarDays className="h-8 w-8" />} />
          ) : (
            <Table>
              <Thead>
                <Tr>
                  {canApprove && <Th>Employee</Th>}
                  <Th>Type</Th>
                  <Th>Dates</Th>
                  <Th>Days</Th>
                  <Th>Status</Th>
                  <Th></Th>
                </Tr>
              </Thead>
              <Tbody>
                {(canApprove ? companyRequests : myRequests).map((r) => (
                  <Tr key={r.id}>
                    {canApprove && "employee" in r && (
                      <Td>
                        {(r as (typeof companyRequests)[number]).employee.firstName} {(r as (typeof companyRequests)[number]).employee.lastName}
                      </Td>
                    )}
                    <Td>{r.leaveType.name}</Td>
                    <Td>
                      {formatDate(r.startDate)} – {formatDate(r.endDate)}
                    </Td>
                    <Td>{r.days}</Td>
                    <Td>
                      <Badge
                        variant={
                          r.status === "APPROVED" ? "success" : r.status === "PENDING" ? "warning" : r.status === "REJECTED" ? "danger" : "default"
                        }
                      >
                        {r.status}
                      </Badge>
                    </Td>
                    <Td>
                      {!canApprove && r.status === "PENDING" && (
                        <form action={cancelLeaveRequestAction.bind(null, r.id)}>
                          <Button type="submit" size="sm" variant="ghost">
                            Cancel
                          </Button>
                        </form>
                      )}
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
