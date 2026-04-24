import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import { cacheSet } from "@/lib/cache";
import { calendarOAuthStateKey, DEFAULT_TTL } from "@/lib/redisKeys";

export const runtime = "nodejs";

const DEFAULT_SCOPE =
  "openid email profile https://www.googleapis.com/auth/calendar.readonly";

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

  if (!isAllowed(user.role, "calendar.oauth.start")) {
    return NextResponse.json(
      { ok: false, error: "role not allowed for calendar.oauth.start (partner role required)" },
      { status: 403 },
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !redirectUri || !clientSecret) {
    return NextResponse.json(
      {
        ok: false,
        error: "Google OAuth is not configured",
        requiredEnv: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI"],
        docs: "/docs/GOOGLE_CALENDAR.md",
      },
      { status: 503 },
    );
  }

  const state = nanoid(24);
  await cacheSet(
    calendarOAuthStateKey(state),
    JSON.stringify({ userId: user.id, ts: new Date().toISOString() }),
    DEFAULT_TTL.calendarOAuthStateSeconds(),
  );

  appendAudit({
    eventType: "calendar.oauth.start",
    actor: user.id,
    detail: { provider: "google" },
  });

  const scope = process.env.GOOGLE_OAUTH_SCOPES?.trim() || DEFAULT_SCOPE;
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", scope);
  url.searchParams.set("state", state);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");

  return NextResponse.redirect(url.toString());
}
