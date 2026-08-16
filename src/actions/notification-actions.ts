"use server";

import { db, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { requireContext } from "@/lib/session";
import { revalidatePath } from "next/cache";

export async function markNotificationReadAction(notificationId: number) {
  const ctx = await requireContext();
  const notif = await db.query.notifications.findFirst({ where: eq(schema.notifications.id, notificationId) });
  if (!notif || notif.userId !== Number(ctx.user.id)) throw new Error("Not found");
  await db.update(schema.notifications).set({ isRead: true }).where(eq(schema.notifications.id, notificationId));
  revalidatePath("/notifications");
}

export async function markAllNotificationsReadAction() {
  const ctx = await requireContext();
  await db
    .update(schema.notifications)
    .set({ isRead: true })
    .where(and(eq(schema.notifications.userId, Number(ctx.user.id)), eq(schema.notifications.isRead, false)));
  revalidatePath("/notifications");
}
