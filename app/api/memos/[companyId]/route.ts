import { NextRequest, NextResponse } from "next/server";
import { listMemos, latestMemo } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ companyId: string }> },
) {
  const { companyId } = await ctx.params;
  const memos = listMemos(companyId);
  const latest = latestMemo(companyId);
  return NextResponse.json({ ok: true, memos, latest });
}
