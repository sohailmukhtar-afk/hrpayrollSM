"use client";

import * as React from "react";
import { useTransition } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  Button,
  Switch,
  Separator,
} from "@/components/ui";
import { MODULE_GROUPS, PERMISSION_LABELS, type PermissionKey } from "@/lib/permissions";
import { updateMembershipPermissionAction } from "@/actions/admin-actions";
import { SlidersHorizontal } from "lucide-react";

export function PermissionsEditor({
  membershipId,
  role,
  permissions,
  userName,
}: {
  membershipId: number;
  role: string;
  permissions: Record<string, boolean>;
  userName: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [local, setLocal] = React.useState<Record<string, boolean>>(permissions);
  const [, startTransition] = useTransition();

  const isAdmin = role === "COMPANY_ADMIN";

  function toggle(key: PermissionKey, value: boolean) {
    setLocal((p) => ({ ...p, [key]: value }));
    startTransition(async () => {
      await updateMembershipPermissionAction(membershipId, key, value);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <SlidersHorizontal className="h-3.5 w-3.5" /> Permissions
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Module access — {userName}</DialogTitle>
          <DialogDescription>
            {isAdmin
              ? "Company Admins automatically have full access to every module."
              : "Choose exactly what this person can see and do."}
          </DialogDescription>
        </DialogHeader>
        {isAdmin ? (
          <p className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-500">
            To restrict this user, change their role away from Company Admin first.
          </p>
        ) : (
          <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
            {MODULE_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{group.label}</p>
                <div className="space-y-2">
                  {group.keys.map((key) => (
                    <div key={key} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2">
                      <span className="text-sm text-slate-700">{PERMISSION_LABELS[key]}</span>
                      <Switch checked={Boolean(local[key])} onCheckedChange={(v) => toggle(key, v)} />
                    </div>
                  ))}
                </div>
                <Separator className="mt-4" />
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end pt-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
