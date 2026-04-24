import { NextResponse } from "next/server";
import { listCompanies } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ ok: true, companies: listCompanies() });
}
