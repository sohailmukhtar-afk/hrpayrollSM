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
import { checkInAction, checkOutAction, createShiftTypeAction, assignShiftAction } from "@/actions/attendance-actions";
import { formatDate, formatDateTime } from "@/lib/utils";
import { CalendarClock, Plus, LogIn, LogOut, Clock } from "lucide-react";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STATUS_VARIANT: Record<string, "success" | "warning" | "danger" | "default" | "info"> = {
  PRESENT: "success",
  LATE: "warning",
  ABSENT: "danger",
  ON_LEAVE: "info",
  HOLIDAY: "default",
  WEEKEND: "default",
};

export default async function AttendancePage() {
  const ctx = await requireContext();
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;
  const companyId = ctx.activeCompanyId;
  const canManage = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.shifts.manage");
  const canView = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.attendance.view") || canManage;

  const today = new Date().toISOString().slice(0, 10);

  let myToday: typeof schema.attendance.$inferSelect | undefined;
  let myShift: string | null = null;
  if (ctx.employee) {
    myToday = await db.query.attendance.findFirst({
      where: and(eq(schema.attendance.employeeId, ctx.employee.id), eq(schema.attendance.date, today)),
    });
    const assignment = await db.query.shiftAssignments.findFirst({
      where: eq(schema.shiftAssignments.employeeId, ctx.employee.id),
      with: { shiftType: true },
      orderBy: (a, { desc }) => [desc(a.effectiveFrom)],
    });
    myShift = assignment ? `${assignment.shiftType.name} (${assignment.shiftType.startTime.slice(0, 5)} - ${assignment.shiftType.endTime.slice(0, 5)})` : null;
  }

  const [shiftTypes, workplaces, employees, todayAttendance] = canManage || canView
    ? await Promise.all([
        db.query.shiftTypes.findMany({ where: eq(schema.shiftTypes.companyId, companyId), with: { workplace: true } }),
        db.query.workplaces.findMany({ where: eq(schema.workplaces.companyId, companyId) }),
        db.query.employees.findMany({ where: and(eq(schema.employees.companyId, companyId), eq(schema.employees.employmentStatus, "ACTIVE")) }),
        db
          .select({
            id: schema.attendance.id,
            date: schema.attendance.date,
            checkIn: schema.attendance.checkIn,
            checkOut: schema.attendance.checkOut,
            status: schema.attendance.status,
            firstName: schema.employees.firstName,
            lastName: schema.employees.lastName,
            employeeCode: schema.employees.employeeCode,
          })
          .from(schema.attendance)
          .innerJoin(schema.employees, eq(schema.attendance.employeeId, schema.employees.id))
          .where(and(eq(schema.employees.companyId, companyId), eq(schema.attendance.date, today)))
          .orderBy(desc(schema.attendance.checkIn)),
      ])
    : [[], [], [], []];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Shifts &amp; Attendance</h1>
        <p className="text-sm text-slate-500">Daily sign-in and shift scheduling.</p>
      </div>

      {ctx.employee && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-slate-500">Today, {formatDate(today)}</p>
              <p className="mt-0.5 font-medium text-slate-800">{myShift ?? "No shift assigned"}</p>
              {myToday && (
                <p className="mt-1 text-xs text-slate-500">
                  Checked in {formatDateTime(myToday.checkIn)}
                  {myToday.checkOut ? ` · Checked out ${formatDateTime(myToday.checkOut)}` : ""}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {myToday?.status && <Badge variant={STATUS_VARIANT[myToday.status] ?? "default"}>{myToday.status}</Badge>}
              <form action={checkInAction}>
                <Button type="submit" variant={myToday?.checkIn ? "secondary" : "primary"}>
                  <LogIn className="h-4 w-4" /> {myToday?.checkIn ? "Re-check in" : "Check in"}
                </Button>
              </form>
              <form action={checkOutAction}>
                <Button type="submit" variant="secondary" disabled={!myToday?.checkIn}>
                  <LogOut className="h-4 w-4" /> Check out
                </Button>
              </form>
            </div>
          </CardContent>
        </Card>
      )}

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <Clock className="h-4 w-4" /> Shift types
            </CardTitle>
            <div className="flex gap-2">
              <FormDialog
                trigger={
                  <Button variant="outline" size="sm">
                    <Plus className="h-3.5 w-3.5" /> New shift type
                  </Button>
                }
                title="Create a shift type"
                action={createShiftTypeAction}
                submitLabel="Create"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <Label htmlFor="name">Shift name</Label>
                    <Input id="name" name="name" required placeholder="General Shift" />
                  </div>
                  <div>
                    <Label htmlFor="startTime">Start time</Label>
                    <Input id="startTime" name="startTime" type="time" defaultValue="09:00" required />
                  </div>
                  <div>
                    <Label htmlFor="endTime">End time</Label>
                    <Input id="endTime" name="endTime" type="time" defaultValue="18:00" required />
                  </div>
                  <div>
                    <Label htmlFor="breakMinutes">Break (minutes)</Label>
                    <Input id="breakMinutes" name="breakMinutes" type="number" defaultValue={60} />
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
                  <div className="col-span-2">
                    <Label>Working days</Label>
                    <div className="flex flex-wrap gap-3">
                      {DAY_LABELS.map((d, idx) => (
                        <label key={d} className="flex items-center gap-1.5 text-sm text-slate-600">
                          <Checkbox name="workingDays" value={idx} defaultChecked={idx >= 0 && idx <= 4} />
                          {d}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </FormDialog>
              <FormDialog
                trigger={
                  <Button size="sm">
                    <Plus className="h-3.5 w-3.5" /> Assign shift
                  </Button>
                }
                title="Assign a shift to an employee"
                action={assignShiftAction}
                submitLabel="Assign"
              >
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="employeeId">Employee</Label>
                    <Select id="employeeId" name="employeeId" required defaultValue="">
                      <option value="" disabled>
                        Select employee
                      </option>
                      {employees.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.firstName} {e.lastName} ({e.employeeCode})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="shiftTypeId">Shift</Label>
                    <Select id="shiftTypeId" name="shiftTypeId" required defaultValue="">
                      <option value="" disabled>
                        Select shift
                      </option>
                      {shiftTypes.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="effectiveFrom">Effective from</Label>
                    <Input id="effectiveFrom" name="effectiveFrom" type="date" required defaultValue={today} />
                  </div>
                </div>
              </FormDialog>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {shiftTypes.length === 0 ? (
              <EmptyState title="No shift types yet" icon={<CalendarClock className="h-8 w-8" />} />
            ) : (
              <Table>
                <Thead>
                  <Tr>
                    <Th>Name</Th>
                    <Th>Timing</Th>
                    <Th>Break</Th>
                    <Th>Workplace</Th>
                    <Th>Working days</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {shiftTypes.map((s) => (
                    <Tr key={s.id}>
                      <Td>{s.name}</Td>
                      <Td>
                        {s.startTime.slice(0, 5)} - {s.endTime.slice(0, 5)}
                      </Td>
                      <Td>{s.breakMinutes} min</Td>
                      <Td>{s.workplace?.name ?? "—"}</Td>
                      <Td>{s.workingDays.map((d) => DAY_LABELS[d]).join(", ")}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {canView && (
        <Card>
          <CardHeader>
            <CardTitle>Today&apos;s attendance</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {todayAttendance.length === 0 ? (
              <EmptyState title="No check-ins recorded yet today" icon={<Clock className="h-8 w-8" />} />
            ) : (
              <Table>
                <Thead>
                  <Tr>
                    <Th>Employee</Th>
                    <Th>Check in</Th>
                    <Th>Check out</Th>
                    <Th>Status</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {todayAttendance.map((a) => (
                    <Tr key={a.id}>
                      <Td>
                        {a.firstName} {a.lastName} <span className="text-xs text-slate-400">({a.employeeCode})</span>
                      </Td>
                      <Td>{a.checkIn ? formatDateTime(a.checkIn) : "—"}</Td>
                      <Td>{a.checkOut ? formatDateTime(a.checkOut) : "—"}</Td>
                      <Td>
                        <Badge variant={STATUS_VARIANT[a.status] ?? "default"}>{a.status.replace("_", " ")}</Badge>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
