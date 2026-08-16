"use server";

import { db, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { requireContext, requirePermission, getCurrentUser, ACTIVE_COMPANY_COOKIE } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { defaultPermissionsForRole, type PermissionKey, type Role } from "@/lib/permissions";

export async function selectCompanyForAdminAction(companyId: number) {
  const user = await getCurrentUser();
  if (!user?.isPlatformAdmin) throw new Error("Forbidden");
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_COMPANY_COOKIE, String(companyId), { httpOnly: false, sameSite: "lax", path: "/" });
  redirect("/admin/users");
}

// ---------------------------------------------------------------- Companies (platform admin only)
export async function createCompanyAction(_prevState: { error?: string } | undefined, formData: FormData) {
  const user = await getCurrentUser();
  if (!user?.isPlatformAdmin) throw new Error("Forbidden");

  const name = String(formData.get("name") || "").trim();
  if (!name) return { error: "Company name is required." };

  await db.insert(schema.companies).values({
    name,
    legalName: String(formData.get("legalName") || name),
    tradeLicenseNo: String(formData.get("tradeLicenseNo") || ""),
    address: String(formData.get("address") || ""),
    documentNoticeDays: Number(formData.get("documentNoticeDays") || 30),
  });

  revalidatePath("/admin/companies");
}

export async function deleteCompanyAction(companyId: number) {
  const user = await getCurrentUser();
  if (!user?.isPlatformAdmin) throw new Error("Forbidden");
  await db.delete(schema.companies).where(eq(schema.companies.id, companyId));
  revalidatePath("/admin/companies");
}

// ---------------------------------------------------------------- Users & roles (company admin)
export async function addUserToCompanyAction(_prevState: { error?: string } | undefined, formData: FormData) {
  const ctx = await requirePermission("admin.users.manage");
  if (!ctx.activeCompanyId) throw new Error("No active company");

  const email = String(formData.get("email") || "").toLowerCase().trim();
  const name = String(formData.get("name") || "").trim();
  const role = String(formData.get("role") || "EMPLOYEE") as Role;
  if (!email || !name) return { error: "Name and email are required." };

  let user = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
  if (!user) {
    const tempPassword = Math.random().toString(36).slice(2, 10) + "A1!";
    const passwordHash = await bcrypt.hash(tempPassword, 10);
    [user] = await db.insert(schema.users).values({ email, name, passwordHash }).returning();
  }

  const existing = await db.query.companyMemberships.findFirst({
    where: and(eq(schema.companyMemberships.userId, user.id), eq(schema.companyMemberships.companyId, ctx.activeCompanyId)),
  });
  if (existing) return { error: "This user is already a member of this company." };

  await db.insert(schema.companyMemberships).values({
    userId: user.id,
    companyId: ctx.activeCompanyId,
    role,
    permissions: defaultPermissionsForRole(role),
  });

  revalidatePath("/admin/users");
}

export async function updateMembershipRoleAction(membershipId: number, role: Role) {
  await requirePermission("admin.users.manage");
  await db
    .update(schema.companyMemberships)
    .set({ role, permissions: defaultPermissionsForRole(role) })
    .where(eq(schema.companyMemberships.id, membershipId));
  revalidatePath("/admin/users");
}

export async function updateMembershipPermissionAction(membershipId: number, key: PermissionKey, value: boolean) {
  const ctx = await requirePermission("admin.users.manage");
  const membership = await db.query.companyMemberships.findFirst({ where: eq(schema.companyMemberships.id, membershipId) });
  if (!membership || membership.companyId !== ctx.activeCompanyId) throw new Error("Not found");
  const perms = { ...(membership.permissions ?? {}), [key]: value };
  await db.update(schema.companyMemberships).set({ permissions: perms }).where(eq(schema.companyMemberships.id, membershipId));
  revalidatePath("/admin/users");
}

export async function toggleMembershipStatusAction(membershipId: number) {
  await requirePermission("admin.users.manage");
  const membership = await db.query.companyMemberships.findFirst({ where: eq(schema.companyMemberships.id, membershipId) });
  if (!membership) throw new Error("Not found");
  await db
    .update(schema.companyMemberships)
    .set({ status: membership.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" })
    .where(eq(schema.companyMemberships.id, membershipId));
  revalidatePath("/admin/users");
}

export async function removeMembershipAction(membershipId: number) {
  await requirePermission("admin.users.manage");
  await db.delete(schema.companyMemberships).where(eq(schema.companyMemberships.id, membershipId));
  revalidatePath("/admin/users");
}

// ---------------------------------------------------------------- Company settings
export async function updateCompanySettingsAction(formData: FormData) {
  const ctx = await requirePermission("admin.company.manage");
  if (!ctx.activeCompanyId) throw new Error("No active company");

  const weekendDaysRaw = formData.getAll("weekendDays").map(Number);

  await db
    .update(schema.companies)
    .set({
      name: String(formData.get("name") || ctx.company?.name),
      legalName: String(formData.get("legalName") || ""),
      tradeLicenseNo: String(formData.get("tradeLicenseNo") || ""),
      address: String(formData.get("address") || ""),
      documentNoticeDays: Number(formData.get("documentNoticeDays") || 30),
      weekendDays: weekendDaysRaw.length ? weekendDaysRaw : [5, 6],
    })
    .where(eq(schema.companies.id, ctx.activeCompanyId));

  revalidatePath("/admin/settings");
}
