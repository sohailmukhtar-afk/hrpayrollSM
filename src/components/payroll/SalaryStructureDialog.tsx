"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Button,
  Input,
  Label,
  Select,
  Separator,
} from "@/components/ui";
import { assignSalaryComponentAction, removeSalaryComponentAction, updateBasicSalaryAction } from "@/actions/payroll-setup-actions";
import { formatCurrency } from "@/lib/utils";
import { Wallet, Trash2 } from "lucide-react";

export interface ComponentTypeOption {
  id: number;
  name: string;
  category: "ALLOWANCE" | "DEDUCTION";
}

export function SalaryStructureDialog({
  employeeId,
  employeeName,
  basicSalary,
  components,
  types,
}: {
  employeeId: number;
  employeeName: string;
  basicSalary: string;
  components: { id: number; typeId: number; typeName: string; category: "ALLOWANCE" | "DEDUCTION"; value: string }[];
  types: ComponentTypeOption[];
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Wallet className="h-3.5 w-3.5" /> Manage
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Salary structure — {employeeName}</DialogTitle>
        </DialogHeader>

        <form
          action={async (fd: FormData) => {
            await updateBasicSalaryAction(undefined, fd);
          }}
          className="mb-4 flex items-end gap-2"
        >
          <input type="hidden" name="employeeId" value={employeeId} />
          <div className="flex-1">
            <Label htmlFor="basicSalary">Basic salary (AED)</Label>
            <Input id="basicSalary" name="basicSalary" type="number" step="0.01" defaultValue={basicSalary} />
          </div>
          <Button type="submit" size="sm">
            Update
          </Button>
        </form>

        <Separator className="mb-4" />

        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Current components</p>
        <div className="mb-4 max-h-52 space-y-1.5 overflow-y-auto">
          {components.length === 0 && <p className="text-sm text-slate-400">No allowances or deductions assigned.</p>}
          {components.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-1.5 text-sm">
              <span className="text-slate-700">
                {c.typeName} <span className="text-xs text-slate-400">({c.category === "ALLOWANCE" ? "+" : "-"})</span>
              </span>
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-800">{formatCurrency(c.value)}</span>
                <form action={removeSalaryComponentAction.bind(null, c.id)}>
                  <Button type="submit" variant="ghost" size="icon" className="h-6 w-6">
                    <Trash2 className="h-3.5 w-3.5 text-red-500" />
                  </Button>
                </form>
              </div>
            </div>
          ))}
        </div>

        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Add / update a component</p>
        <form
          action={async (fd: FormData) => {
            await assignSalaryComponentAction(undefined, fd);
          }}
          className="grid grid-cols-2 gap-3"
        >
          <input type="hidden" name="employeeId" value={employeeId} />
          <div className="col-span-2">
            <Label htmlFor="typeId">Component</Label>
            <Select id="typeId" name="typeId" required defaultValue="">
              <option value="" disabled>
                Select component
              </option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.category === "ALLOWANCE" ? "Allowance" : "Deduction"})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="value">Amount (AED)</Label>
            <Input id="value" name="value" type="number" step="0.01" required />
          </div>
          <div>
            <Label htmlFor="effectiveFrom">Effective from</Label>
            <Input id="effectiveFrom" name="effectiveFrom" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
          </div>
          <div className="col-span-2 flex justify-end">
            <Button type="submit" size="sm">
              Save component
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
