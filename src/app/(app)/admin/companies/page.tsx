import { getCurrentUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { sql, eq } from "drizzle-orm";
import { Card, CardContent, Button, Input, Label, Badge } from "@/components/ui";
import { FormDialog } from "@/components/forms/FormDialog";
import { createCompanyAction, selectCompanyForAdminAction } from "@/actions/admin-actions";
import { Building2, Plus, Users } from "lucide-react";

export default async function CompaniesPage() {
  const user = await getCurrentUser();
  if (!user?.isPlatformAdmin) redirect("/dashboard");

  const companies = await db
    .select({
      id: schema.companies.id,
      name: schema.companies.name,
      tradeLicenseNo: schema.companies.tradeLicenseNo,
      address: schema.companies.address,
      employeeCount: sql<number>`(select count(*) from ${schema.employees} where ${schema.employees.companyId} = ${schema.companies.id})::int`,
      userCount: sql<number>`(select count(*) from ${schema.companyMemberships} where ${schema.companyMemberships.companyId} = ${schema.companies.id})::int`,
    })
    .from(schema.companies)
    .orderBy(schema.companies.name);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Companies</h1>
          <p className="text-sm text-slate-500">Manage every company on this platform.</p>
        </div>
        <FormDialog
          trigger={
            <Button>
              <Plus className="h-4 w-4" /> Add company
            </Button>
          }
          title="Add a new company"
          description="Create a new tenant. You can add users and employees afterwards."
          action={createCompanyAction}
          submitLabel="Create company"
        >
          <div>
            <Label htmlFor="name">Company name</Label>
            <Input id="name" name="name" required placeholder="Acme Trading LLC" />
          </div>
          <div>
            <Label htmlFor="legalName">Legal name</Label>
            <Input id="legalName" name="legalName" placeholder="Acme Trading LLC" />
          </div>
          <div>
            <Label htmlFor="tradeLicenseNo">Trade licence number</Label>
            <Input id="tradeLicenseNo" name="tradeLicenseNo" placeholder="DXB-123456" />
          </div>
          <div>
            <Label htmlFor="address">Address</Label>
            <Input id="address" name="address" placeholder="Dubai, UAE" />
          </div>
          <div>
            <Label htmlFor="documentNoticeDays">Document expiry notice period (days)</Label>
            <Input id="documentNoticeDays" name="documentNoticeDays" type="number" defaultValue={30} />
          </div>
        </FormDialog>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {companies.map((c) => (
          <Card key={c.id}>
            <CardContent className="space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
                  <Building2 className="h-5 w-5" />
                </div>
                <Badge variant="info">{c.tradeLicenseNo || "No licence"}</Badge>
              </div>
              <div>
                <p className="font-medium text-slate-900">{c.name}</p>
                <p className="text-xs text-slate-500">{c.address}</p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> {c.employeeCount} employees
                </span>
                <span>{c.userCount} users</span>
              </div>
              <form action={selectCompanyForAdminAction.bind(null, c.id)}>
                <Button type="submit" variant="secondary" size="sm" className="w-full">
                  Manage this company
                </Button>
              </form>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
