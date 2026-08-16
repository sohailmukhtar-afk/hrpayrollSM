import { NextRequest, NextResponse } from "next/server";
import { runDocumentExpiryCheck } from "@/actions/document-actions";

// Wire this up to an external scheduler (Vercel Cron, system crontab + curl,
// GitHub Actions schedule, etc.) hitting this URL once a day, e.g.:
//   curl -H "Authorization: Bearer $CRON_SECRET" https://yourapp.com/api/cron/check-document-expiry
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const result = await runDocumentExpiryCheck();
  return NextResponse.json({ ok: true, ...result });
}
