import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { Card, CardContent, Button, Input, Label, Select, Badge, Table, Thead, Tbody, Tr, Th, Td, Avatar, AvatarFallback } from "@/components/ui";
import { FormDialog } from "@/components/forms/FormDialog";
import { addUserToCompanyAction, toggleMembershipStatusAction, removeMembershipAction } from "@/actions/admin-actions";
import { RoleSelect } from "@/components/admin/RoleSelect";
import { PermissionsEditor } from "@/components/admin/PermissionsEditor";
import { ROLE_LABELS } from "@/lib/permissions";
import { initials } from "@/lib/utils";
import { Plus, UserX, UserCheck, Trash2 } from "lucide-react";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

export default async function UsersPage() {
  const ctx = await requirePermission("admin.users.manage");
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;

  const members = await db.query.companyMemberships.findMany({
    where: eq(schema.companyMemberships.companyId, ctx.activeCompanyId),
    with: { user: true },
    orderBy: (m, { asc }) => [asc(m.role)],
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Users &amp; Roles</h1>
          <p className="text-sm text-slate-500">
            Add or remove users for <strong>{ctx.company?.name}</strong> and control exactly what they can access.
          </p>
        </div>
        <FormDialog
          trigger={
            <Button>
              <Plus className="h-4 w-4" /> Add user
            </Button>
          }
          title="Add a user to this company"
          description="If the email doesn't exist yet, a new account will be created automatically."
          action={addUserToCompanyAction}
          submitLabel="Add user"
        >
          <div>
            <Label htmlFor="name">Full name</Label>
            <Input id="name" name="name" required placeholder="Jane Doe" />
          </div>
          <div>
            <Label htmlFor="email">Email address</Label>
            <Input id="email" name="email" type="email" required placeholder="jane@company.com" />
          </div>
          <div>
            <Label htmlFor="role">Role</Label>
            <Select id="role" name="role" defaultValue="EMPLOYEE">
              {Object.entries(ROLE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        </FormDialog>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>User</Th>
                <Th>Role</Th>
                <Th>Status</Th>
                <Th>Access</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {members.map((m) => (
                <Tr key={m.id}>
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback>{initials(m.user.name)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium text-slate-800">{m.user.name}</p>
                        <p className="text-xs text-slate-500">{m.user.email}</p>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <RoleSelect membershipId={m.id} role={m.role} />
                  </Td>
                  <Td>
                    <Badge variant={m.status === "ACTIVE" ? "success" : "danger"}>{m.status}</Badge>
                  </Td>
                  <Td>
                    <PermissionsEditor
                      membershipId={m.id}
                      role={m.role}
                      permissions={m.permissions ?? {}}
                      userName={m.user.name}
                    />
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      <form action={toggleMembershipStatusAction.bind(null, m.id)}>
                        <Button type="submit" variant="ghost" size="icon" title={m.status === "ACTIVE" ? "Suspend" : "Reactivate"}>
                          {m.status === "ACTIVE" ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                        </Button>
                      </form>
                      <form action={removeMembershipAction.bind(null, m.id)}>
                        <Button type="submit" variant="ghost" size="icon" title="Remove from company">
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </form>
                    </div>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
