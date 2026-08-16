import { requireContext } from "@/lib/session";
import { db, schema } from "@/db";
import { eq, desc } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Card, CardContent, Button, Table, Thead, Tbody, Tr, Th, Td, EmptyState } from "@/components/ui";
import { formatCurrency, monthName } from "@/lib/utils";
import { Wallet, Eye } from "lucide-react";
import Link from "next/link";

export default async function MyPayslipsPage() {
  const ctx = await requireContext();
  if (!ctx.employee) redirect("/dashboard");

  const payslips = await db.query.payslips.findMany({
    where: eq(schema.payslips.employeeId, ctx.employee.id),
    with: { payrollRun: true },
    orderBy: desc(schema.payslips.id),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">My Payslips</h1>
        <p className="text-sm text-slate-500">Download or view your monthly payslips.</p>
      </div>

      <Card>
        <CardContent className="p-0">
          {payslips.length === 0 ? (
            <EmptyState title="No payslips yet" icon={<Wallet className="h-8 w-8" />} />
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Period</Th>
                  <Th>Basic</Th>
                  <Th>Net pay</Th>
                  <Th></Th>
                </Tr>
              </Thead>
              <Tbody>
                {payslips.map((p) => (
                  <Tr key={p.id}>
                    <Td>
                      {monthName(p.payrollRun.periodMonth)} {p.payrollRun.periodYear}
                    </Td>
                    <Td>{formatCurrency(p.basicSalary)}</Td>
                    <Td className="font-medium text-slate-900">{formatCurrency(p.netSalary)}</Td>
                    <Td>
                      <Link href={`/print/payslips/${p.id}`} target="_blank">
                        <Button variant="outline" size="sm">
                          <Eye className="h-3.5 w-3.5" /> View
                        </Button>
                      </Link>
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
