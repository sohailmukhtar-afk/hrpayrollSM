"use server";

import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { requirePermission } from "@/lib/session";
import { revalidatePath } from "next/cache";

type ActionResult = { error?: string } | undefined;

export async function addTravelRecordAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requirePermission("hr.travel.manage");

  const employeeId = Number(formData.get("employeeId"));
  const travelDate = String(formData.get("travelDate") || "");
  if (!employeeId || !travelDate) return { error: "Employee and travel date are required." };

  await db.insert(schema.travelRecords).values({
    employeeId,
    purpose: String(formData.get("purpose") || "Annual Vacation"),
    destination: String(formData.get("destination") || ""),
    travelDate,
    returnDate: (formData.get("returnDate") as string) || null,
    ticketProvider: (formData.get("ticketProvider") as (typeof schema.ticketProviderEnum.enumValues)[number]) || "COMPANY",
    ticketCost: String(formData.get("ticketCost") || "0"),
    currency: String(formData.get("currency") || "AED"),
    notes: String(formData.get("notes") || ""),
  });

  revalidatePath("/hr/travel");
}

export async function deleteTravelRecordAction(recordId: number) {
  const ctx = await requirePermission("hr.travel.manage");
  const record = await db.query.travelRecords.findFirst({ where: eq(schema.travelRecords.id, recordId), with: { employee: true } });
  if (!record || record.employee.companyId !== ctx.activeCompanyId) throw new Error("Not found");
  await db.delete(schema.travelRecords).where(eq(schema.travelRecords.id, recordId));
  revalidatePath("/hr/travel");
}
