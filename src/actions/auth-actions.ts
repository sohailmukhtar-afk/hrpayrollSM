"use server";

import { signIn, signOut } from "@/auth";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { ACTIVE_COMPANY_COOKIE } from "@/lib/session";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";

export async function loginAction(_prevState: { error?: string } | undefined, formData: FormData) {
  const email = String(formData.get("email") || "").toLowerCase().trim();
  const password = String(formData.get("password") || "");

  try {
    await signIn("credentials", { email, password, redirect: false });
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: "Invalid email or password." };
    }
    throw err;
  }

  // Determine landing page based on memberships
  const user = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
  if (user) {
    const memberships = await db.query.companyMemberships.findMany({
      where: eq(schema.companyMemberships.userId, user.id),
    });
    if (memberships.length === 1) {
      const cookieStore = await cookies();
      cookieStore.set(ACTIVE_COMPANY_COOKIE, String(memberships[0].companyId), {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
      });
      redirect("/dashboard");
    } else if (memberships.length > 1) {
      redirect("/select-company");
    } else if (user.isPlatformAdmin) {
      redirect("/admin/companies");
    }
  }
  redirect("/dashboard");
}

export async function logoutAction() {
  await signOut({ redirect: false });
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_COMPANY_COOKIE);
  redirect("/login");
}

export async function selectCompanyAction(companyId: number) {
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_COMPANY_COOKIE, String(companyId), {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
  });
  redirect("/dashboard");
}
