"use client";

import * as React from "react";
import Link from "next/link";
import { Input, Table, Thead, Tbody, Tr, Th, Td, Badge, Avatar, AvatarFallback, EmptyState } from "@/components/ui";
import { initials, formatCurrency } from "@/lib/utils";
import { Search, Users } from "lucide-react";

export interface EmployeeRow {
  id: number;
  employeeCode: string;
  firstName: string;
  lastName: string;
  department: string | null;
  position: string | null;
  workplace: string | null;
  employmentStatus: string;
  basicSalary: string;
  joiningDate: string;
}

const STATUS_VARIANT: Record<string, "success" | "warning" | "danger" | "default"> = {
  ACTIVE: "success",
  ON_LEAVE: "warning",
  SUSPENDED: "warning",
  TERMINATED: "danger",
  RESIGNED: "danger",
};

export function EmployeeTable({ employees }: { employees: EmployeeRow[] }) {
  const [query, setQuery] = React.useState("");

  const filtered = employees.filter((e) => {
    const q = query.toLowerCase();
    return (
      !q ||
      `${e.firstName} ${e.lastName}`.toLowerCase().includes(q) ||
      e.employeeCode.toLowerCase().includes(q) ||
      (e.department ?? "").toLowerCase().includes(q) ||
      (e.position ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input placeholder="Search by name, code, department…" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No employees found" icon={<Users className="h-8 w-8" />} />
      ) : (
        <Table>
          <Thead>
            <Tr>
              <Th>Employee</Th>
              <Th>Department</Th>
              <Th>Position</Th>
              <Th>Workplace</Th>
              <Th>Basic salary</Th>
              <Th>Status</Th>
            </Tr>
          </Thead>
          <Tbody>
            {filtered.map((e) => (
              <Tr key={e.id}>
                <Td>
                  <Link href={`/hr/employees/${e.id}`} className="flex items-center gap-2.5">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>{initials(`${e.firstName} ${e.lastName}`)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-slate-800 hover:underline">
                        {e.firstName} {e.lastName}
                      </p>
                      <p className="text-xs text-slate-500">{e.employeeCode}</p>
                    </div>
                  </Link>
                </Td>
                <Td>{e.department ?? "—"}</Td>
                <Td>{e.position ?? "—"}</Td>
                <Td>{e.workplace ?? "—"}</Td>
                <Td>{formatCurrency(e.basicSalary)}</Td>
                <Td>
                  <Badge variant={STATUS_VARIANT[e.employmentStatus] ?? "default"}>{e.employmentStatus.replace("_", " ")}</Badge>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}
    </div>
  );
}
