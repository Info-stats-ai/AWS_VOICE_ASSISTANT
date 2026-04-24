import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import type { CalendarStatusPayload } from "@/lib/calendar/types";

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

  if (!isAllowed(user.role, "calendar.status")) {
    return NextResponse.json(
      { ok: false, error: "role not allowed for calendar.status" },
      { status: 403 },
    );
  }

  const tz = process.env.CALENDAR_DEFAULT_TIMEZONE ?? "America/Los_Angeles";
  const oauthReady = googleOAuthEnvReady();
  const displayHint =
    process.env.NEXT_PUBLIC_CALENDAR_DISPLAY_EMAIL?.trim() ||
    process.env.CALENDAR_DISPLAY_EMAIL?.trim() ||
    null;

  appendAudit({
    eventType: "calendar.status.query",
    actor: user.id,
    detail: { oauthEnvReady: oauthReady, timeZone: tz },
  });

  const body: CalendarStatusPayload = {
    ok: true,
    userId: user.id,
    dataSource: "synthetic",
    connection: oauthReady ? "oauth_configured" : "disconnected",
    googleOAuthEnvReady: oauthReady,
    displayEmailHint: displayHint,
    timeZone: tz,
    spoken: oauthReady
      ? "Google Calendar can be linked; availability stays on sample data until you finish OAuth and token storage."
      : "Using sample calendar data. Configure Google OAuth environment variables to enable linking.",
    screen:
      `**Calendar:** illustrative free/busy by default. OAuth env ${
        oauthReady ? "ready (link flow exists)" : "not configured"
      }. ` +
      (displayHint
        ? `Display hint: \`${displayHint}\` (cosmetic only; real email comes from Google after consent).`
        : "Set `NEXT_PUBLIC_CALENDAR_DISPLAY_EMAIL` for a UI hint (optional)."),
  };

  return NextResponse.json(body);
}
