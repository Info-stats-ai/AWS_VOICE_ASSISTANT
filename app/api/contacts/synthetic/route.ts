import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import { generateSyntheticContacts } from "@/lib/syntheticContacts";
import { cacheSet, cacheBackend } from "@/lib/cache";
import { outreachSessionKey, DEFAULT_TTL } from "@/lib/redisKeys";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId") ?? "u_omkar";
  const count = Math.min(
    12,
    Math.max(1, Number(req.nextUrl.searchParams.get("count") ?? "6")),
  );
  const seed = req.nextUrl.searchParams.get("seed") ?? userId;

  const user = getUser(userId);
  if (!user) {
    return NextResponse.json({ ok: false, error: "unknown user" }, { status: 401 });
  }

  appendAudit({
    eventType: "auth.verify",
    actor: user.id,
    detail: { name: user.name, role: user.role },
  });
  appendAudit({
    eventType: "policy.check",
    actor: user.id,
    detail: { role: user.role, allowed: allowedTools(user.role) },
  });

  if (!isAllowed(user.role, "synthetic.contacts")) {
    return NextResponse.json(
      { ok: false, error: "role not allowed for synthetic.contacts" },
      { status: 403 },
    );
  }

  const contacts = generateSyntheticContacts(seed, count);
  const sessionId = nanoid(10);
  await cacheSet(
    outreachSessionKey(userId, sessionId),
    JSON.stringify({ contacts, seed, count }),
    DEFAULT_TTL.outreachSessionSeconds(),
  );

  appendAudit({
    eventType: "synthetic.contacts",
    actor: user.id,
    detail: { count: contacts.length, sessionId, backend: cacheBackend() },
  });

  return NextResponse.json({
    ok: true,
    contacts,
    sessionId,
    dataMode: "synthetic" as const,
  });
}
