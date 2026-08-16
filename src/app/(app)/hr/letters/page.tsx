import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq, and, desc } from "drizzle-orm";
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
  Textarea,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  EmptyState,
} from "@/components/ui";
import { FormDialog } from "@/components/forms/FormDialog";
import { createLetterTemplateAction, generateLetterAction, deleteGeneratedLetterAction } from "@/actions/letter-actions";
import { formatDate } from "@/lib/utils";
import { FileText, Plus, Eye, Trash2 } from "lucide-react";
import Link from "next/link";
import { NoActiveCompany } from "@/components/shared/NoActiveCompany";

const PLACEHOLDER_HELP =
  "Available placeholders: {{employee.fullName}}, {{employee.firstName}}, {{employee.lastName}}, {{employee.employeeCode}}, {{employee.position}}, {{employee.department}}, {{employee.joiningDate}}, {{employee.basicSalary}}, {{employee.nationality}}, {{company.name}}, {{company.address}}, {{today}}";

export default async function LettersPage() {
  const ctx = await requirePermission("hr.letters.view");
  if (!ctx.activeCompanyId) return <NoActiveCompany isPlatformAdmin={ctx.user.isPlatformAdmin} />;
  const companyId = ctx.activeCompanyId;
  const canManage = ctx.user.isPlatformAdmin || can(ctx.membership, "hr.letters.manage");

  const [templates, employees, generated] = await Promise.all([
    db.query.letterTemplates.findMany({ where: eq(schema.letterTemplates.companyId, companyId) }),
    db.query.employees.findMany({ where: and(eq(schema.employees.companyId, companyId), eq(schema.employees.employmentStatus, "ACTIVE")) }),
    db.query.generatedLetters.findMany({
      with: { employee: true, template: true },
      orderBy: desc(schema.generatedLetters.generatedAt),
      limit: 30,
    }),
  ]);
  const companyGenerated = generated.filter((g) => g.employee.companyId === companyId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">HR Letters</h1>
          <p className="text-sm text-slate-500">Design templates once, generate personalised letters instantly.</p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <FormDialog
              trigger={
                <Button variant="secondary">
                  <Plus className="h-4 w-4" /> New template
                </Button>
              }
              title="Create a letter template"
              description={PLACEHOLDER_HELP}
              action={createLetterTemplateAction}
              submitLabel="Save template"
            >
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="name">Template name</Label>
                    <Input id="name" name="name" required placeholder="Experience Certificate" />
                  </div>
                  <div>
                    <Label htmlFor="type">Type</Label>
                    <Select id="type" name="type" defaultValue="CUSTOM">
                      <option value="EXPERIENCE">Experience letter</option>
                      <option value="SALARY_CERTIFICATE">Salary certificate</option>
                      <option value="BANK_LETTER">Bank letter</option>
                      <option value="NOC">NOC</option>
                      <option value="OFFER">Offer letter</option>
                      <option value="WARNING">Warning letter</option>
                      <option value="TERMINATION">Termination letter</option>
                      <option value="CUSTOM">Custom</option>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label htmlFor="bodyHtml">Letter body (HTML)</Label>
                  <Textarea id="bodyHtml" name="bodyHtml" rows={8} required placeholder="<p>Dear {{employee.fullName}}, ...</p>" />
                </div>
              </div>
            </FormDialog>
            <FormDialog
              trigger={
                <Button>
                  <FileText className="h-4 w-4" /> Generate letter
                </Button>
              }
              title="Generate a letter"
              action={generateLetterAction}
              submitLabel="Generate"
            >
              <div className="space-y-3">
                <div>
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
                <div>
                  <Label htmlFor="templateId">Template</Label>
                  <Select id="templateId" name="templateId" required defaultValue="">
                    <option value="" disabled>
                      Select template
                    </option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </FormDialog>
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Templates ({templates.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {templates.length === 0 ? (
            <EmptyState title="No templates yet" icon={<FileText className="h-8 w-8" />} />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((t) => (
                <div key={t.id} className="rounded-lg border border-slate-100 p-3">
                  <p className="text-sm font-medium text-slate-800">{t.name}</p>
                  <p className="text-xs text-slate-400">{t.type.replace("_", " ")}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Generated letters</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {companyGenerated.length === 0 ? (
            <EmptyState title="No letters generated yet" icon={<FileText className="h-8 w-8" />} />
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Employee</Th>
                  <Th>Template</Th>
                  <Th>Generated</Th>
                  <Th></Th>
                </Tr>
              </Thead>
              <Tbody>
                {companyGenerated.map((g) => (
                  <Tr key={g.id}>
                    <Td>
                      {g.employee.firstName} {g.employee.lastName}
                    </Td>
                    <Td>{g.template.name}</Td>
                    <Td>{formatDate(g.generatedAt)}</Td>
                    <Td>
                      <div className="flex gap-1">
                        <Link href={`/print/letters/${g.id}`} target="_blank">
                          <Button variant="ghost" size="icon" title="View / print">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </Link>
                        {canManage && (
                          <form action={deleteGeneratedLetterAction.bind(null, g.id)}>
                            <Button type="submit" variant="ghost" size="icon" title="Delete">
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </form>
                        )}
                      </div>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
