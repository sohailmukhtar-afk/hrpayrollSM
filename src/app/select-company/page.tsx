import { getMyMemberships, getCurrentUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { selectCompanyAction } from "@/actions/auth-actions";
import { Card, CardContent } from "@/components/ui";
import { ROLE_LABELS } from "@/lib/permissions";
import { Building2, ChevronRight } from "lucide-react";

export default async function SelectCompanyPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const memberships = await getMyMemberships();

  if (memberships.length === 0) redirect(user.isPlatformAdmin ? "/admin/companies" : "/no-access");
  if (memberships.length === 1) {
    await selectCompanyAction(memberships[0].companyId);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <h1 className="mb-1 text-xl font-semibold text-slate-900">Choose a company</h1>
        <p className="mb-6 text-sm text-slate-500">You have access to multiple companies on this platform.</p>
        <div className="space-y-3">
          {memberships.map((m) => (
            <form key={m.companyId} action={selectCompanyAction.bind(null, m.companyId)}>
              <button type="submit" className="w-full text-left">
                <Card className="transition hover:border-slate-400 hover:shadow-md">
                  <CardContent className="flex items-center justify-between gap-3 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900">{m.company.name}</p>
                        <p className="text-xs text-slate-500">{ROLE_LABELS[m.role]}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </CardContent>
                </Card>
              </button>
            </form>
          ))}
        </div>
      </div>
    </div>
  );
}
