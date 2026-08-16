"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, Button, Badge, Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui";
import { waiveInstallmentAction } from "@/actions/loan-actions";
import { formatCurrency, monthName } from "@/lib/utils";
import { CalendarRange } from "lucide-react";

const STATUS_VARIANT: Record<string, "success" | "warning" | "default"> = {
  DEDUCTED: "success",
  PENDING: "warning",
  WAIVED: "default",
};

export function LoanScheduleDialog({
  employeeName,
  installments,
  canManage,
}: {
  employeeName: string;
  installments: { id: number; installmentNo: number; dueMonth: number; dueYear: number; amount: string; status: string }[];
  canManage: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <CalendarRange className="h-3.5 w-3.5" /> Schedule
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Repayment schedule — {employeeName}</DialogTitle>
        </DialogHeader>
        <Table>
          <Thead>
            <Tr>
              <Th>#</Th>
              <Th>Due</Th>
              <Th>Amount</Th>
              <Th>Status</Th>
              {canManage && <Th></Th>}
            </Tr>
          </Thead>
          <Tbody>
            {installments.map((i) => (
              <Tr key={i.id}>
                <Td>{i.installmentNo}</Td>
                <Td>
                  {monthName(i.dueMonth)} {i.dueYear}
                </Td>
                <Td>{formatCurrency(i.amount)}</Td>
                <Td>
                  <Badge variant={STATUS_VARIANT[i.status] ?? "default"}>{i.status}</Badge>
                </Td>
                {canManage && (
                  <Td>
                    {i.status === "PENDING" && (
                      <form action={waiveInstallmentAction.bind(null, i.id)}>
                        <Button type="submit" variant="ghost" size="sm">
                          Waive
                        </Button>
                      </form>
                    )}
                  </Td>
                )}
              </Tr>
            ))}
          </Tbody>
        </Table>
      </DialogContent>
    </Dialog>
  );
}
