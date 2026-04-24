import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import { runFriendRecommendations } from "@/lib/recommendations";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    userId?: string;
    transcript?: string;
    timeZone?: string;
    language?: string;
    blendImported?: boolean;
    contactCount?: number;
  };

  const transcript = (body.transcript ?? "").trim();
  if (!transcript) {
    return NextResponse.json({ ok: false, error: "transcript is required" }, { status: 400 });
  }

  const userId = body.userId ?? "u_omkar";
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

  if (!isAllowed(user.role, "friends.recommend")) {
    return NextResponse.json(
      { ok: false, error: "role not allowed for friends.recommend" },
      { status: 403 },
    );
  }

  const tz =
    body.timeZone?.trim() ||
    process.env.CALENDAR_DEFAULT_TIMEZONE ||
    "America/Los_Angeles";

  const payload = await runFriendRecommendations({
    ownerUserId: user.id,
    transcript,
    timeZone: tz,
    languageCode: body.language ?? "en",
    blendImported: Boolean(body.blendImported),
    contactCount: body.contactCount,
  });

  appendAudit({
    eventType: "friends.recommend",
    actor: user.id,
    detail: {
      top: payload.recommendations[0]?.displayName ?? null,
      count: payload.recommendations.length,
      dataMode: payload.dataMode,
    },
  });

  return NextResponse.json(payload);
}
