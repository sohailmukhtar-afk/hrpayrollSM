import { requireContext } from "@/lib/session";
import { db, schema } from "@/db";
import { eq, desc } from "drizzle-orm";
import { Card, CardHeader, CardTitle, CardContent, Button, Badge, EmptyState } from "@/components/ui";
import { markNotificationReadAction, markAllNotificationsReadAction } from "@/actions/notification-actions";
import { formatDateTime } from "@/lib/utils";
import { Bell, CheckCheck } from "lucide-react";
import Link from "next/link";

const TYPE_VARIANT: Record<string, "info" | "warning" | "success" | "danger" | "default" | "purple"> = {
  DOCUMENT_EXPIRY: "warning",
  LEAVE_REQUEST: "info",
  LEAVE_APPROVED: "success",
  LEAVE_REJECTED: "danger",
  PAYROLL_PROCESSED: "purple",
  LOAN_APPROVED: "success",
  GENERAL: "default",
};

export default async function NotificationsPage() {
  const ctx = await requireContext();

  const notifications = await db.query.notifications.findMany({
    where: eq(schema.notifications.userId, Number(ctx.user.id)),
    orderBy: desc(schema.notifications.createdAt),
    limit: 100,
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500">{unreadCount} unread</p>
        </div>
        {unreadCount > 0 && (
          <form action={markAllNotificationsReadAction}>
            <Button type="submit" variant="secondary">
              <CheckCheck className="h-4 w-4" /> Mark all as read
            </Button>
          </form>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {notifications.length === 0 ? (
            <EmptyState title="No notifications yet" icon={<Bell className="h-8 w-8" />} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {notifications.map((n) => (
                <li key={n.id} className={`flex items-start justify-between gap-4 px-5 py-4 ${!n.isRead ? "bg-slate-50/70" : ""}`}>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center gap-2">
                      <Badge variant={TYPE_VARIANT[n.type] ?? "default"}>{n.type.replace("_", " ")}</Badge>
                      {!n.isRead && <span className="h-1.5 w-1.5 rounded-full bg-slate-900" />}
                    </div>
                    <p className="text-sm font-medium text-slate-800">{n.title}</p>
                    <p className="text-sm text-slate-500">{n.message}</p>
                    <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    {n.link && (
                      <Link href={n.link} className="text-xs font-medium text-slate-500 hover:text-slate-800">
                        View
                      </Link>
                    )}
                    {!n.isRead && (
                      <form action={markNotificationReadAction.bind(null, n.id)}>
                        <Button type="submit" variant="ghost" size="sm">
                          Mark read
                        </Button>
                      </form>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
