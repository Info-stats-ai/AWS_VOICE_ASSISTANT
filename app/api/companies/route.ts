import { NextResponse } from "next/server";
import { listCompanies } from "@/lib/db";
import { isDiligenceEnabled } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  if (!isDiligenceEnabled()) {
    return NextResponse.json(
      { ok: false, error: "diligence features are disabled" },
      { status: 404 },
    );
  }

  return NextResponse.json({ ok: true, companies: listCompanies() });
}
