import { requirePermission } from "@/lib/session";
import { Card, CardContent, CardHeader, CardTitle, Button, Input, Label, Checkbox } from "@/components/ui";
import { updateCompanySettingsAction } from "@/actions/admin-actions";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function CompanySettingsPage() {
  const ctx = await requirePermission("admin.company.manage");
  const company = ctx.company;
  if (!company) return null;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Company Settings</h1>
        <p className="text-sm text-slate-500">General information and platform-wide defaults for {company.name}.</p>
      </div>

      <form action={updateCompanySettingsAction}>
        <Card>
          <CardHeader>
            <CardTitle>Company details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="name">Company name</Label>
              <Input id="name" name="name" defaultValue={company.name} required />
            </div>
            <div>
              <Label htmlFor="legalName">Legal name</Label>
              <Input id="legalName" name="legalName" defaultValue={company.legalName ?? ""} />
            </div>
            <div>
              <Label htmlFor="tradeLicenseNo">Trade licence number</Label>
              <Input id="tradeLicenseNo" name="tradeLicenseNo" defaultValue={company.tradeLicenseNo ?? ""} />
            </div>
            <div>
              <Label htmlFor="address">Address</Label>
              <Input id="address" name="address" defaultValue={company.address ?? ""} />
            </div>
            <div>
              <Label htmlFor="documentNoticeDays">Document expiry notice period (days)</Label>
              <Input
                id="documentNoticeDays"
                name="documentNoticeDays"
                type="number"
                defaultValue={company.documentNoticeDays}
              />
              <p className="mt-1 text-xs text-slate-500">
                Employees and admins are notified this many days before a passport, visa, ID or other tracked
                document expires.
              </p>
            </div>
            <div>
              <Label>Weekend days</Label>
              <div className="flex flex-wrap gap-3">
                {DAYS.map((d, idx) => (
                  <label key={d} className="flex items-center gap-1.5 text-sm text-slate-600">
                    <Checkbox name="weekendDays" value={idx} defaultChecked={company.weekendDays?.includes(idx)} />
                    {d}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">Default for UAE is Friday &amp; Saturday.</p>
            </div>
            <Button type="submit">Save changes</Button>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
