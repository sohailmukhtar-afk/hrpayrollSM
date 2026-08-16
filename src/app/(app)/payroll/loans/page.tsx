import { requireContext } from "@/lib/session";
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
import { LoanScheduleDialog } from "@/components/payroll/LoanScheduleDialog";
import { requestLoanAction, createLoanAction, approveLoanAction, rejectLoanAction } from "@/actions/loan-actions";
import { formatCurrency, formatDate } from "@/lib/utils";
import { HandCoins, Plus, Check, X } from "lucide-react";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

const STATUS_VARIANT: Record<string, "success" | "warning" | "danger" | "default"> = {
  ACTIVE: "success",
  PENDING: "warning",
  REJECTED: "danger",
  CLOSED: "default",
  CANCELLED: "default",
};

export default async function LoansPage() {
  const ctx = await requireContext();
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;
  const companyId = ctx.activeCompanyId;
  const canManage = ctx.user.isPlatformAdmin || can(ctx.membership, "payroll.loans.manage");

  const allLoans = await db.query.loans.findMany({
    where: eq(schema.loans.companyId, companyId),
    with: { employee: true, installments: true },
    orderBy: desc(schema.loans.createdAt),
  });

  const visibleLoans = canManage ? allLoans : allLoans.filter((l) => l.employeeId === ctx.employee?.id);
  const pending = allLoans.filter((l) => l.status === "PENDING");

  let employees: (typeof schema.employees.$inferSelect)[] = [];
  if (canManage) {
    employees = await db.query.employees.findMany({ where: and(eq(schema.employees.companyId, companyId), eq(schema.employees.employmentStatus, "ACTIVE")) });
  }

  function outstanding(loan: (typeof allLoans)[number]) {
    return loan.installments.filter((i) => i.status === "PENDING").reduce((s, i) => s + Number(i.amount), 0);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Loans</h1>
          <p className="text-sm text-slate-500">Employee loans, repaid automatically through monthly payroll.</p>
        </div>
        <div className="flex gap-2">
          {ctx.employee && (
            <FormDialog
              trigger={
                <Button variant="secondary">
                  <Plus className="h-4 w-4" /> Request a loan
                </Button>
              }
              title="Request a loan"
              action={requestLoanAction}
              submitLabel="Submit request"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="principal">Amount (AED)</Label>
                  <Input id="principal" name="principal" type="number" step="0.01" required />
                </div>
                <div>
                  <Label htmlFor="tenorMonths">Repayment tenor (months)</Label>
                  <Input id="tenorMonths" name="tenorMonths" type="number" required />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="reason">Reason</Label>
                  <Textarea id="reason" name="reason" rows={3} />
                </div>
              </div>
            </FormDialog>
          )}
          {canManage && (
            <FormDialog
              trigger={
                <Button>
                  <Plus className="h-4 w-4" /> New loan (auto-approved)
                </Button>
              }
              title="Create and approve a loan"
              description="This generates the monthly repayment schedule immediately."
              action={createLoanAction}
              submitLabel="Create loan"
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
                  <Label htmlFor="principal">Amount (AED)</Label>
                  <Input id="principal" name="principal" type="number" step="0.01" required />
                </div>
                <div>
                  <Label htmlFor="tenorMonths">Tenor (months)</Label>
                  <Input id="tenorMonths" name="tenorMonths" type="number" required />
                </div>
                <div>
                  <Label htmlFor="disbursementDate">Disbursement date</Label>
                  <Input id="disbursementDate" name="disbursementDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="reason">Reason</Label>
                  <Textarea id="reason" name="reason" rows={2} />
                </div>
              </div>
            </FormDialog>
          )}
        </div>
      </div>

      {canManage && pending.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending requests <Badge variant="warning">{pending.length}</Badge></CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <Thead>
                <Tr>
                  <Th>Employee</Th>
                  <Th>Amount</Th>
                  <Th>Tenor</Th>
                  <Th>Reason</Th>
                  <Th></Th>
                </Tr>
              </Thead>
              <Tbody>
                {pending.map((l) => (
                  <Tr key={l.id}>
                    <Td>
                      {l.employee.firstName} {l.employee.lastName}
                    </Td>
                    <Td>{formatCurrency(l.principal)}</Td>
                    <Td>{l.tenorMonths} months</Td>
                    <Td className="max-w-[220px] truncate">{l.reason}</Td>
                    <Td>
                      <div className="flex gap-1">
                        <form action={approveLoanAction.bind(null, l.id, new Date().toISOString().slice(0, 10))}>
                          <Button type="submit" size="sm" variant="secondary">
                            <Check className="h-3.5 w-3.5 text-emerald-600" /> Approve
                          </Button>
                        </form>
                        <form action={rejectLoanAction.bind(null, l.id)}>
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
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{canManage ? "All loans" : "My loans"}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {visibleLoans.length === 0 ? (
            <EmptyState title="No loans yet" icon={<HandCoins className="h-8 w-8" />} />
          ) : (
            <Table>
              <Thead>
                <Tr>
                  {canManage && <Th>Employee</Th>}
                  <Th>Principal</Th>
                  <Th>Monthly</Th>
                  <Th>Tenor</Th>
                  <Th>Disbursed</Th>
                  <Th>Outstanding</Th>
                  <Th>Status</Th>
                  <Th></Th>
                </Tr>
              </Thead>
              <Tbody>
                {visibleLoans.map((l) => (
                  <Tr key={l.id}>
                    {canManage && (
                      <Td>
                        {l.employee.firstName} {l.employee.lastName}
                      </Td>
                    )}
                    <Td>{formatCurrency(l.principal)}</Td>
                    <Td>{formatCurrency(l.monthlyInstallment)}</Td>
                    <Td>{l.tenorMonths} months</Td>
                    <Td>{formatDate(l.disbursementDate)}</Td>
                    <Td>{formatCurrency(outstanding(l))}</Td>
                    <Td>
                      <Badge variant={STATUS_VARIANT[l.status] ?? "default"}>{l.status}</Badge>
                    </Td>
                    <Td>
                      {l.installments.length > 0 && (
                        <LoanScheduleDialog
                          employeeName={`${l.employee.firstName} ${l.employee.lastName}`}
                          installments={l.installments}
                          canManage={canManage}
                        />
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
