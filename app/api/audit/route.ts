import { NextRequest, NextResponse } from "next/server";
import { listAuditRecent, listAuditSince, verifyChain } from "@/lib/audit";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const afterId = Number(req.nextUrl.searchParams.get("after") ?? "0");
  const limit = Number(req.nextUrl.searchParams.get("limit") ?? "100");

  const events =
    afterId > 0 ? listAuditSince(afterId, limit) : listAuditRecent(limit);
  const chain = verifyChain();

  return NextResponse.json({
    ok: true,
    events,
    chainValid: chain.valid,
    brokenAt: chain.brokenAt ?? null,
  });
}
