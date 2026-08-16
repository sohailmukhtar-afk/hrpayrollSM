import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq, and } from "drizzle-orm";
import { can } from "@/lib/permissions";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  Input,
  Label,
  Select,
  Checkbox,
  Badge,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  EmptyState,
} from "@/components/ui";
import { FormDialog } from "@/components/forms/FormDialog";
import { addEmployeeDocumentAction, createDocumentTypeAction, deleteEmployeeDocumentAction, runDocumentExpiryCheckAction } from "@/actions/document-actions";
import { formatDate } from "@/lib/utils";
import { FileWarning, Plus, Trash2, RefreshCcw, Settings2 } from "lucide-react";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

export default async function DocumentsPage() {
  const ctx = await requirePermission("hr.documents.view");
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;
  const companyId = ctx.activeCompanyId;
  const canManage = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.documents.manage");
  // Anyone who can browse the employee directory can see everyone's documents;
  // a plain employee can only see their own — documents are personal/sensitive.
  const canViewAll = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.employees.view") || canManage;
  const noticeDays = ctx.company?.documentNoticeDays ?? 30;
  const noticeDate = new Date();
  noticeDate.setDate(noticeDate.getDate() + noticeDays);
  const today = new Date();

  const scopeFilter = canViewAll
    ? eq(schema.employees.companyId, companyId)
    : and(eq(schema.employees.companyId, companyId), eq(schema.employees.id, ctx.employee?.id ?? -1));

  const [documents, documentTypes, employees] = await Promise.all([
    db
      .select({
        id: schema.employeeDocuments.id,
        documentNumber: schema.employeeDocuments.documentNumber,
        issueDate: schema.employeeDocuments.issueDate,
        expiryDate: schema.employeeDocuments.expiryDate,
        docTypeName: schema.documentTypes.name,
        firstName: schema.employees.firstName,
        lastName: schema.employees.lastName,
        employeeId: schema.employees.id,
      })
      .from(schema.employeeDocuments)
      .innerJoin(schema.employees, eq(schema.employeeDocuments.employeeId, schema.employees.id))
      .innerJoin(schema.documentTypes, eq(schema.employeeDocuments.documentTypeId, schema.documentTypes.id))
      .where(scopeFilter)
      .orderBy(schema.employeeDocuments.expiryDate),
    db.query.documentTypes.findMany({ where: eq(schema.documentTypes.companyId, companyId) }),
    db.query.employees.findMany({ where: and(eq(schema.employees.companyId, companyId), eq(schema.employees.employmentStatus, "ACTIVE")) }),
  ]);

  function statusFor(expiryDate: string | null) {
    if (!expiryDate) return { label: "No expiry", variant: "default" as const };
    const d = new Date(expiryDate);
    if (d < today) return { label: "Expired", variant: "danger" as const };
    if (d <= noticeDate) return { label: "Expiring soon", variant: "warning" as const };
    return { label: "Valid", variant: "success" as const };
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Documents</h1>
          <p className="text-sm text-slate-500">
            Passports, visas, IDs and more — notified {noticeDays} days before expiry (change in Company Settings).
          </p>
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <form action={runDocumentExpiryCheckAction}>
              <Button type="submit" variant="secondary">
                <RefreshCcw className="h-4 w-4" /> Run expiry check now
              </Button>
            </form>
            <FormDialog
              trigger={
                <Button variant="secondary">
                  <Settings2 className="h-4 w-4" /> Document types
                </Button>
              }
              title="Add a document type"
              action={createDocumentTypeAction}
              submitLabel="Add"
            >
              <div className="space-y-3">
                <div>
                  <Label htmlFor="name">Name</Label>
                  <Input id="name" name="name" required placeholder="e.g. Driving Licence" />
                </div>
                <label className="flex items-center gap-1.5 text-sm text-slate-600">
                  <Checkbox name="hasExpiry" defaultChecked /> Has an expiry date
                </label>
              </div>
            </FormDialog>
            <FormDialog
              trigger={
                <Button>
                  <Plus className="h-4 w-4" /> Add document
                </Button>
              }
              title="Add an employee document"
              action={addEmployeeDocumentAction}
              submitLabel="Save"
            >
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <Label htmlFor="employeeId">Employee</Label>
                  <Select id="employeeId" name="employeeId" required defaultValue="">
                    <option value="" disabled>
                      Select employee
                    </option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.firstName} {e.lastName}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="col-span-2">
                  <Label htmlFor="documentTypeId">Document type</Label>
                  <Select id="documentTypeId" name="documentTypeId" required defaultValue="">
                    <option value="" disabled>
                      Select type
                    </option>
                    {documentTypes.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="col-span-2">
                  <Label htmlFor="documentNumber">Document number</Label>
                  <Input id="documentNumber" name="documentNumber" />
                </div>
                <div>
                  <Label htmlFor="issueDate">Issue date</Label>
                  <Input id="issueDate" name="issueDate" type="date" />
                </div>
                <div>
                  <Label htmlFor="expiryDate">Expiry date</Label>
                  <Input id="expiryDate" name="expiryDate" type="date" />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="notifyDaysBefore">Custom notice period (days, optional)</Label>
                  <Input id="notifyDaysBefore" name="notifyDaysBefore" type="number" placeholder={`Default: ${noticeDays}`} />
                </div>
              </div>
            </FormDialog>
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All documents ({documents.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {documents.length === 0 ? (
            <EmptyState title="No documents on file" icon={<FileWarning className="h-8 w-8" />} />
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Employee</Th>
                  <Th>Document</Th>
                  <Th>Number</Th>
                  <Th>Issue date</Th>
                  <Th>Expiry date</Th>
                  <Th>Status</Th>
                  {canManage && <Th></Th>}
                </Tr>
              </Thead>
              <Tbody>
                {documents.map((d) => {
                  const status = statusFor(d.expiryDate);
                  return (
                    <Tr key={d.id}>
                      <Td>
                        {d.firstName} {d.lastName}
                      </Td>
                      <Td>{d.docTypeName}</Td>
                      <Td>{d.documentNumber || "—"}</Td>
                      <Td>{formatDate(d.issueDate)}</Td>
                      <Td>{formatDate(d.expiryDate)}</Td>
                      <Td>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </Td>
                      {canManage && (
                        <Td>
                          <form action={deleteEmployeeDocumentAction.bind(null, d.id)}>
                            <Button type="submit" variant="ghost" size="icon">
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </form>
                        </Td>
                      )}
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
