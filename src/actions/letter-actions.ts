"use server";

import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { requirePermission } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { buildLetterContext, renderTemplate } from "@/lib/letter-template";

type ActionResult = { error?: string } | undefined;

export async function createLetterTemplateAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.letters.manage");
  if (!ctx.activeCompanyId) return { error: "No active company" };

  const name = String(formData.get("name") || "").trim();
  const bodyHtml = String(formData.get("bodyHtml") || "").trim();
  if (!name || !bodyHtml) return { error: "Name and letter body are required." };

  await db.insert(schema.letterTemplates).values({
    companyId: ctx.activeCompanyId,
    name,
    type: (formData.get("type") as (typeof schema.letterTypeEnum.enumValues)[number]) || "CUSTOM",
    bodyHtml,
  });

  revalidatePath("/hr/letters");
}

export async function generateLetterAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("hr.letters.manage");
  if (!ctx.activeCompanyId || !ctx.company) return { error: "No active company" };

  const employeeId = Number(formData.get("employeeId"));
  const templateId = Number(formData.get("templateId"));
  if (!employeeId || !templateId) return { error: "Employee and template are required." };

  const employee = await db.query.employees.findFirst({
    where: eq(schema.employees.id, employeeId),
    with: { department: true, position: true },
  });
  const template = await db.query.letterTemplates.findFirst({ where: eq(schema.letterTemplates.id, templateId) });
  if (!employee || !template) return { error: "Employee or template not found." };

  const context = buildLetterContext(employee, ctx.company);
  const content = renderTemplate(template.bodyHtml, context);

  await db.insert(schema.generatedLetters).values({
    employeeId,
    templateId,
    generatedBy: Number(ctx.user.id),
    content,
  });

  revalidatePath("/hr/letters");
}

export async function deleteGeneratedLetterAction(letterId: number) {
  const ctx = await requirePermission("hr.letters.manage");
  const letter = await db.query.generatedLetters.findFirst({ where: eq(schema.generatedLetters.id, letterId), with: { employee: true } });
  if (!letter || letter.employee.companyId !== ctx.activeCompanyId) throw new Error("Not found");
  await db.delete(schema.generatedLetters).where(eq(schema.generatedLetters.id, letterId));
  revalidatePath("/hr/letters");
}
