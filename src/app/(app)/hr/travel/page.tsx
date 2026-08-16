import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq, and, desc } from "drizzle-orm";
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
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  EmptyState,
  Badge,
} from "@/components/ui";
import { FormDialog } from "@/components/forms/FormDialog";
import { addTravelRecordAction, deleteTravelRecordAction } from "@/actions/travel-actions";
import { formatDate, formatCurrency } from "@/lib/utils";
import { Plane, Plus, Trash2 } from "lucide-react";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

export default async function TravelPage() {
  const ctx = await requirePermission("hr.travel.view");
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;
  const companyId = ctx.activeCompanyId;
  const canManage = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.travel.manage");
  const canViewAll = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.employees.view") || canManage;

  const [records, employees] = await Promise.all([
    db.query.travelRecords.findMany({
      with: { employee: true },
      orderBy: desc(schema.travelRecords.travelDate),
    }),
    db.query.employees.findMany({ where: and(eq(schema.employees.companyId, companyId), eq(schema.employees.employmentStatus, "ACTIVE")) }),
  ]);

  const visible = records.filter((r) => r.employee.companyId === companyId && (canViewAll || r.employeeId === ctx.employee?.id));
  const totalSpend = visible.reduce((sum, r) => sum + Number(r.ticketCost), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Travel</h1>
          <p className="text-sm text-slate-500">Annual vacation tickets and travel costs.</p>
        </div>
        {canManage && (
          <FormDialog
            trigger={
              <Button>
                <Plus className="h-4 w-4" /> Add travel record
              </Button>
            }
            title="Add a travel record"
            action={addTravelRecordAction}
            submitLabel="Save"
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Label htmlFor="employeeId">Employee</Label>
                <Select id="employeeId" name="employeeId" required defaultValue="">
                  <option value="" disabled>
                    Select employee
                  </option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="purpose">Purpose</Label>
                <Input id="purpose" name="purpose" defaultValue="Annual Vacation" />
              </div>
              <div>
                <Label htmlFor="destination">Destination</Label>
                <Input id="destination" name="destination" placeholder="e.g. Manila, Philippines" />
              </div>
              <div>
                <Label htmlFor="travelDate">Travel date</Label>
                <Input id="travelDate" name="travelDate" type="date" required />
              </div>
              <div>
                <Label htmlFor="returnDate">Return date</Label>
                <Input id="returnDate" name="returnDate" type="date" />
              </div>
              <div>
                <Label htmlFor="ticketProvider">Ticket provided by</Label>
                <Select id="ticketProvider" name="ticketProvider" defaultValue="COMPANY">
                  <option value="COMPANY">Company (booked directly)</option>
                  <option value="EMPLOYEE_REIMBURSED">Employee — reimbursed</option>
                  <option value="SELF">Employee — self funded</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="ticketCost">Ticket cost</Label>
                <Input id="ticketCost" name="ticketCost" type="number" step="0.01" defaultValue={0} />
              </div>
              <div>
                <Label htmlFor="currency">Currency</Label>
                <Input id="currency" name="currency" defaultValue="AED" />
              </div>
              <div className="col-span-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea id="notes" name="notes" rows={2} />
              </div>
            </div>
          </FormDialog>
        )}
      </div>

      {canViewAll && (
        <Card>
          <CardContent className="flex items-center justify-between py-4">
            <span className="text-sm text-slate-500">Total ticket spend on record</span>
            <span className="text-lg font-semibold text-slate-900">{formatCurrency(totalSpend)}</span>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Travel history</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {visible.length === 0 ? (
            <EmptyState title="No travel records yet" icon={<Plane className="h-8 w-8" />} />
          ) : (
            <Table>
              <Thead>
                <Tr>
                  {canViewAll && <Th>Employee</Th>}
                  <Th>Purpose</Th>
                  <Th>Destination</Th>
                  <Th>Travel dates</Th>
                  <Th>Provider</Th>
                  <Th>Cost</Th>
                  {canManage && <Th></Th>}
                </Tr>
              </Thead>
              <Tbody>
                {visible.map((r) => (
                  <Tr key={r.id}>
                    {canViewAll && (
                      <Td>
                        {r.employee.firstName} {r.employee.lastName}
                      </Td>
                    )}
                    <Td>{r.purpose}</Td>
                    <Td>{r.destination || "—"}</Td>
                    <Td>
                      {formatDate(r.travelDate)}
                      {r.returnDate ? ` – ${formatDate(r.returnDate)}` : ""}
                    </Td>
                    <Td>
                      <Badge variant={r.ticketProvider === "COMPANY" ? "info" : "default"}>{r.ticketProvider.replace("_", " ")}</Badge>
                    </Td>
                    <Td>{formatCurrency(r.ticketCost, r.currency)}</Td>
                    {canManage && (
                      <Td>
                        <form action={deleteTravelRecordAction.bind(null, r.id)}>
                          <Button type="submit" variant="ghost" size="icon">
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </form>
                      </Td>
                    )}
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
