import { requireContext } from "@/lib/session";
import { buildNav } from "@/lib/nav";
import { AppShell } from "@/components/layout/AppShell";
import { db, schema } from "@/db";
import { and, eq } from "drizzle-orm";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext();

  const nav = buildNav(ctx.membership, ctx.user.isPlatformAdmin, Boolean(ctx.employee));

  const unread = ctx.activeCompanyId
    ? await db.query.notifications.findMany({
        where: and(
          eq(schema.notifications.userId, Number(ctx.user.id)),
          eq(schema.notifications.isRead, false)
        ),
      })
    : [];

  return (
    <AppShell
      nav={nav}
      userName={ctx.user.name ?? ctx.user.email ?? "User"}
      userEmail={ctx.user.email ?? ""}
      companyName={ctx.company?.name ?? null}
      memberships={ctx.memberships.map((m) => ({ companyId: m.companyId, companyName: m.company.name, role: m.role }))}
      activeCompanyId={ctx.activeCompanyId}
      unreadNotifications={unread.length}
    >
      {children}
    </AppShell>
  );
}
