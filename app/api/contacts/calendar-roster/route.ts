import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import { buildContactCalendarRoster } from "@/lib/contacts/calendarRoster";

export const runtime = "nodejs";

function googleOAuthEnvReady(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim() &&
      process.env.GOOGLE_REDIRECT_URI?.trim(),
  );
}

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId") ?? "u_omkar";
  const timeZone =
    req.nextUrl.searchParams.get("timeZone")?.trim() ||
    process.env.CALENDAR_DEFAULT_TIMEZONE ||
    "America/Los_Angeles";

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

  if (!isAllowed(user.role, "friends.list") || !isAllowed(user.role, "synthetic.contacts")) {
    return NextResponse.json(
      { ok: false, error: "role not allowed for calendar roster" },
      { status: 403 },
    );
  }

  const oauthReady = googleOAuthEnvReady();
  const { from, to, rows } = buildContactCalendarRoster({
    ownerUserId: user.id,
    timeZone,
    syntheticCount: 10,
    maxRows: 14,
  });

  appendAudit({
    eventType: "calendar.roster.view",
    actor: user.id,
    detail: { count: rows.length, from, to, timeZone },
  });

  return NextResponse.json({
    ok: true,
    userId: user.id,
    timeZone,
    from,
    to,
    dataSource: "synthetic" as const,
    googleOAuthEnvReady: oauthReady,
    connection: oauthReady ? "oauth_configured" : "disconnected",
    contacts: rows,
  });
}
