import { requirePermission } from "@/lib/session";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { formatDate } from "@/lib/utils";
import { PrintButton } from "@/components/print/PrintButton";

export default async function LetterPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requirePermission("hr.letters.view");

  const letter = await db.query.generatedLetters.findFirst({
    where: eq(schema.generatedLetters.id, Number(id)),
    with: { employee: true, template: true },
  });
  if (!letter || letter.employee.companyId !== ctx.activeCompanyId) notFound();

  return (
    <div>
      <PrintButton />
      <div className="rounded-xl border border-slate-200 bg-white p-10 shadow-sm print:border-0 print:shadow-none">
        <div className="mb-8 flex items-center justify-between border-b border-slate-200 pb-6">
          <div>
            <p className="text-lg font-semibold text-slate-900">{ctx.company?.name}</p>
            <p className="text-sm text-slate-500">{ctx.company?.address}</p>
          </div>
          <p className="text-sm text-slate-400">{formatDate(letter.generatedAt)}</p>
        </div>
        <h1 className="mb-6 text-center text-lg font-semibold uppercase tracking-wide text-slate-800">{letter.template.name}</h1>
        <div
          className="space-y-4 text-sm leading-relaxed text-slate-700 [&_p]:mb-3 [&_strong]:font-semibold [&_strong]:text-slate-900"
          dangerouslySetInnerHTML={{ __html: letter.content }}
        />
        <div className="mt-16 text-sm text-slate-600">
          <p>Authorised Signatory</p>
          <p className="mt-8 border-t border-slate-300 pt-1 text-xs text-slate-400">{ctx.company?.name}</p>
        </div>
      </div>
    </div>
  );
}
