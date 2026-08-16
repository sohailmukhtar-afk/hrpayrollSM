"use server";

import { db, schema } from "@/db";
import { and, eq, lte, isNotNull } from "drizzle-orm";
import { requirePermission } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { sendEmail } from "@/lib/email";
import { formatDate } from "@/lib/utils";

type ActionResult = { error?: string } | undefined;

export async function createDocumentTypeAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.documents.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };
  const name = String(formData.get("name") || "").trim();
  if (!name) return { error: "Name is required." };
  await db.insert(schema.documentTypes).values({ companyId: ctx.activeCompanyId, name, hasExpiry: formData.get("hasExpiry") !== "off" });
  revalidatePath("/hr/documents");
}

export async function addEmployeeDocumentAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.documents.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };

  const employeeId = Number(formData.get("employeeId"));
  const documentTypeId = Number(formData.get("documentTypeId"));
  if (!employeeId || !documentTypeId) return { error: "Employee and document type are required." };

  await db.insert(schema.employeeDocuments).values({
    employeeId,
    documentTypeId,
    documentNumber: String(formData.get("documentNumber") || ""),
    issueDate: (formData.get("issueDate") as string) || null,
    expiryDate: (formData.get("expiryDate") as string) || null,
    notifyDaysBefore: formData.get("notifyDaysBefore") ? Number(formData.get("notifyDaysBefore")) : null,
  });

  revalidatePath("/hr/documents");
}

export async function deleteEmployeeDocumentAction(documentId: number) {
  const ctx = await requirePermission("hr.documents.manage");
  const doc = await db.query.employeeDocuments.findFirst({ where: eq(schema.employeeDocuments.id, documentId), with: { employee: true } });
  if (!doc || doc.employee.companyId !== ctx.activeCompanyId) throw new Error("Not found");
  await db.delete(schema.employeeDocuments).where(eq(schema.employeeDocuments.id, documentId));
  revalidatePath("/hr/documents");
}

/**
 * Scans all companies for documents nearing expiry (within the company's
 * configured notice period) or already expired, and fires an in-app +
 * email notification to Company Admins / HR Managers once per document.
 * Safe to call repeatedly (idempotent via the `notified` flag) — intended
 * to be triggered manually from the Documents page, or wired to a real
 * scheduler hitting GET /api/cron/check-document-expiry.
 */
export async function runDocumentExpiryCheck(companyId?: number) {
  const companies = companyId
    ? [await db.query.companies.findFirst({ where: eq(schema.companies.id, companyId) })].filter(Boolean)
    : await db.query.companies.findMany();

  let notified = 0;

  for (const company of companies) {
    if (!company) continue;
    const noticeDate = new Date();
    noticeDate.setDate(noticeDate.getDate() + company.documentNoticeDays);

    const expiring = await db
      .select({
        id: schema.employeeDocuments.id,
        expiryDate: schema.employeeDocuments.expiryDate,
        notified: schema.employeeDocuments.notified,
        docName: schema.documentTypes.name,
        firstName: schema.employees.firstName,
        lastName: schema.employees.lastName,
      })
      .from(schema.employeeDocuments)
      .innerJoin(schema.employees, eq(schema.employeeDocuments.employeeId, schema.employees.id))
      .innerJoin(schema.documentTypes, eq(schema.employeeDocuments.documentTypeId, schema.documentTypes.id))
      .where(
        and(
          eq(schema.employees.companyId, company.id),
          isNotNull(schema.employeeDocuments.expiryDate),
          lte(schema.employeeDocuments.expiryDate, noticeDate.toISOString().slice(0, 10)),
          eq(schema.employeeDocuments.notified, false)
        )
      );

    if (expiring.length === 0) continue;

    const recipients = await db.query.companyMemberships.findMany({ where: eq(schema.companyMemberships.companyId, company.id), with: { user: true } });
    // Only alert people responsible for the whole company's documents (not every
    // employee who merely has permission to view their own record).
    const toNotify = recipients.filter((m) => m.role === "COMPANY_ADMIN" || m.role === "HR_MANAGER");

    for (const doc of expiring) {
      const isExpired = new Date(doc.expiryDate!) < new Date();
      const message = `${doc.firstName} ${doc.lastName}'s ${doc.docName} ${isExpired ? "has expired" : `expires on ${formatDate(doc.expiryDate)}`}.`;

      for (const m of toNotify) {
        await db.insert(schema.notifications).values({
          userId: m.userId,
          companyId: company.id,
          type: "DOCUMENT_EXPIRY",
          title: isExpired ? "Document expired" : "Document expiring soon",
          message,
          link: "/hr/documents",
        });
        await sendEmail({
          to: m.user.email,
          subject: isExpired ? "Document expired" : "Document expiring soon",
          html: `<p>${message}</p>`,
        });
      }

      await db.update(schema.employeeDocuments).set({ notified: true }).where(eq(schema.employeeDocuments.id, doc.id));
      notified++;
    }
  }

  revalidatePath("/hr/documents");
  return { notified };
}

export async function runDocumentExpiryCheckAction() {
  const ctx = await requirePermission("hr.documents.manage");
  if (!ctx.activeCompanyId) return;
  await runDocumentExpiryCheck(ctx.activeCompanyId);
}
