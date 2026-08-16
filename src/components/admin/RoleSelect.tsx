"use client";

import { useTransition } from "react";
import { Select } from "@/components/ui";
import { ROLE_LABELS, type Role } from "@/lib/permissions";
import { updateMembershipRoleAction } from "@/actions/admin-actions";

export function RoleSelect({ membershipId, role, disabled }: { membershipId: number; role: Role; disabled?: boolean }) {
  const [pending, startTransition] = useTransition();

  return (
    <Select
      defaultValue={role}
      disabled={disabled || pending}
      className="h-8 text-xs"
      onChange={(e) => {
        const value = e.target.value as Role;
        startTransition(async () => {
          await updateMembershipRoleAction(membershipId, value);
        });
      }}
    >
      {Object.entries(ROLE_LABELS).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </Select>
  );
}
