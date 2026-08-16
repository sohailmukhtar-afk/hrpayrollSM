import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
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
import { createComponentTypeAction, deleteComponentTypeAction } from "@/actions/payroll-setup-actions";
import { formatCurrency } from "@/lib/utils";
import { SlidersHorizontal, Plus, Trash2 } from "lucide-react";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

const CALC_LABEL: Record<string, string> = {
  FIXED: "Fixed amount",
  PERCENT_OF_BASIC: "% of basic",
  PERCENT_OF_GROSS: "% of gross",
};

export default async function PayrollTypesPage() {
  const ctx = await requirePermission("payroll.types.manage");
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;

  const types = await db.query.allowanceDeductionTypes.findMany({ where: eq(schema.allowanceDeductionTypes.companyId, ctx.activeCompanyId) });
  const allowances = types.filter((t) => t.category === "ALLOWANCE");
  const deductions = types.filter((t) => t.category === "DEDUCTION");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Allowances &amp; Deductions</h1>
          <p className="text-sm text-slate-500">Define the salary components used across payroll.</p>
        </div>
        <FormDialog
          trigger={
            <Button>
              <Plus className="h-4 w-4" /> New component
            </Button>
          }
          title="New allowance or deduction type"
          action={createComponentTypeAction}
          submitLabel="Create"
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" required placeholder="e.g. Housing Allowance" />
            </div>
            <div>
              <Label htmlFor="category">Category</Label>
              <Select id="category" name="category" defaultValue="ALLOWANCE">
                <option value="ALLOWANCE">Allowance</option>
                <option value="DEDUCTION">Deduction</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="calcType">Calculation</Label>
              <Select id="calcType" name="calcType" defaultValue="FIXED">
                <option value="FIXED">Fixed amount</option>
                <option value="PERCENT_OF_BASIC">% of basic salary</option>
                <option value="PERCENT_OF_GROSS">% of gross salary</option>
              </Select>
            </div>
            <div className="col-span-2">
              <Label htmlFor="defaultValue">Default value</Label>
              <Input id="defaultValue" name="defaultValue" type="number" step="0.01" defaultValue={0} />
            </div>
            <div className="col-span-2 flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-1.5 text-sm text-slate-600">
                <Checkbox name="recurring" defaultChecked /> Recurring every month
              </label>
              <label className="flex items-center gap-1.5 text-sm text-slate-600">
                <Checkbox name="taxable" /> Taxable
              </label>
              <label className="flex items-center gap-1.5 text-sm text-slate-600">
                <Checkbox name="countsForGratuity" /> Counts toward gratuity
              </label>
            </div>
          </div>
        </FormDialog>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ComponentTable title="Allowances" items={allowances} />
        <ComponentTable title="Deductions" items={deductions} />
      </div>
    </div>
  );
}

function ComponentTable({ title, items }: { title: string; items: (typeof schema.allowanceDeductionTypes.$inferSelect)[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          <SlidersHorizontal className="h-4 w-4" /> {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {items.length === 0 ? (
          <EmptyState title={`No ${title.toLowerCase()} yet`} />
        ) : (
          <Table>
            <Thead>
              <Tr>
                <Th>Name</Th>
                <Th>Calculation</Th>
                <Th>Default</Th>
                <Th>Flags</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.map((t) => (
                <Tr key={t.id}>
                  <Td>{t.name}</Td>
                  <Td>{CALC_LABEL[t.calcType]}</Td>
                  <Td>{t.calcType === "FIXED" ? formatCurrency(t.defaultValue) : `${t.defaultValue}%`}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {t.recurring && <Badge variant="info">Recurring</Badge>}
                      {t.taxable && <Badge variant="warning">Taxable</Badge>}
                      {t.countsForGratuity && <Badge variant="purple">Gratuity</Badge>}
                    </div>
                  </Td>
                  <Td>
                    <form action={deleteComponentTypeAction.bind(null, t.id)}>
                      <Button type="submit" variant="ghost" size="icon">
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </form>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
