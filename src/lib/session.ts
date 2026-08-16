import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { can, type PermissionKey } from "@/lib/permissions";

export const ACTIVE_COMPANY_COOKIE = "active_company_id";

export async function getCurrentUser() {
  const session = await auth();
  if (!session?.user) return null;
  return session.user;
}

export async function getMyMemberships() {
  const user = await getCurrentUser();
  if (!user) return [];
  return db.query.companyMemberships.findMany({
    where: eq(schema.companyMemberships.userId, Number(user.id)),
    with: { company: true },
  });
}

export async function getActiveCompanyId(): Promise<number | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(ACTIVE_COMPANY_COOKIE)?.value;
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * Full session context for pages: user + active company + membership (role/permissions).
 * Redirects to /login if unauthenticated, or /select-company if no active company chosen.
 */
export async function requireContext() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const memberships = await getMyMemberships();

  if (memberships.length === 0 && !user.isPlatformAdmin) {
    redirect("/no-access");
  }

  const cookieCompanyId = await getActiveCompanyId();
  let activeCompanyId: number | null = null;
  let adminManagedCompany: (typeof schema.companies.$inferSelect) | null = null;

  if (cookieCompanyId && memberships.some((m) => m.companyId === cookieCompanyId)) {
    activeCompanyId = cookieCompanyId;
  } else if (cookieCompanyId && user.isPlatformAdmin) {
    // Platform admin browsing a company they aren't formally a member of.
    const company = await db.query.companies.findFirst({ where: eq(schema.companies.id, cookieCompanyId) });
    if (company) {
      activeCompanyId = cookieCompanyId;
      adminManagedCompany = company;
    }
  }

  if (activeCompanyId === null) {
    if (memberships.length === 1) {
      activeCompanyId = memberships[0].companyId;
    } else if (memberships.length > 1) {
      redirect("/select-company");
    }
    // else: platform admin with no memberships and no valid cookie -> activeCompanyId stays null
  }

  const membership = memberships.find((m) => m.companyId === activeCompanyId) ?? null;

  const employee = activeCompanyId
    ? await db.query.employees.findFirst({
        where: and(
          eq(schema.employees.userId, Number(user.id)),
          eq(schema.employees.companyId, activeCompanyId)
        ),
      })
    : null;

  return {
    user,
    memberships,
    activeCompanyId,
    company: membership?.company ?? adminManagedCompany,
    membership,
    employee,
  };
}

export async function requirePermission(key: PermissionKey) {
  const ctx = await requireContext();
  if (ctx.user.isPlatformAdmin) return ctx;
  if (!can(ctx.membership, key)) {
    redirect("/dashboard?denied=1");
  }
  return ctx;
}
