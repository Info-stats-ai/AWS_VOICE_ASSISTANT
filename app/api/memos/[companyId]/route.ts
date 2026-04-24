import { NextRequest, NextResponse } from "next/server";
import { listMemos, latestMemo } from "@/lib/db";
import { isDiligenceEnabled } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ companyId: string }> },
) {
  if (!isDiligenceEnabled()) {
    return NextResponse.json(
      { ok: false, error: "diligence features are disabled" },
      { status: 404 },
    );
  }

  const { companyId } = await ctx.params;
  const memos = listMemos(companyId);
  const latest = latestMemo(companyId);
  return NextResponse.json({ ok: true, memos, latest });
}
