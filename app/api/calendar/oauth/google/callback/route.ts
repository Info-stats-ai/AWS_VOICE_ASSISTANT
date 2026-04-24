import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { cacheGet } from "@/lib/cache";
import { calendarOAuthStateKey } from "@/lib/redisKeys";

export const runtime = "nodejs";

/**
 * Exchanges authorization code for tokens.
 * **Production:** persist refresh_token in durable storage (Postgres), never return to browser.
 * This route currently performs the exchange for validation only and does not store tokens.
 */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const err = req.nextUrl.searchParams.get("error");

  if (err) {
    appendAudit({
      eventType: "calendar.oauth.callback",
      actor: "unknown",
      detail: { error: err, stage: "provider_error" },
    });
    return NextResponse.json(
      { ok: false, error: `Google OAuth error: ${err}` },
      { status: 400 },
    );
  }

  if (!code || !state) {
    return NextResponse.json(
      { ok: false, error: "Missing code or state" },
      { status: 400 },
    );
  }

  const raw = await cacheGet(calendarOAuthStateKey(state));
  if (!raw) {
    appendAudit({
      eventType: "calendar.oauth.callback",
      actor: "unknown",
      detail: { error: "invalid_state", stage: "cache_miss" },
    });
    return NextResponse.json(
      { ok: false, error: "Invalid or expired OAuth state" },
      { status: 400 },
    );
  }

  let userId = "unknown";
  try {
    const parsed = JSON.parse(raw) as { userId?: string };
    userId = parsed.userId ?? "unknown";
  } catch {
    // leave unknown
  }

  const user = getUser(userId);
  if (!user) {
    return NextResponse.json({ ok: false, error: "unknown user for state" }, { status: 400 });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim();

  if (!clientId || !clientSecret || !redirectUri) {
    return NextResponse.json({ ok: false, error: "OAuth server misconfigured" }, { status: 503 });
  }

  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const tokenJson = (await tokenRes.json()) as Record<string, unknown>;

  if (!tokenRes.ok) {
    appendAudit({
      eventType: "calendar.oauth.callback",
      actor: user.id,
      detail: {
        stage: "token_exchange_failed",
        status: tokenRes.status,
        error: tokenJson.error ?? "unknown",
      },
    });
    return NextResponse.json(
      { ok: false, error: "Token exchange failed", detail: tokenJson },
      { status: 400 },
    );
  }

  appendAudit({
    eventType: "calendar.oauth.callback",
    actor: user.id,
    detail: {
      stage: "token_received_not_persisted",
      note: "Store refresh_token in Postgres (or encrypted vault) before production; never log raw tokens.",
    },
  });

  /** Dev-only: never enable in production Akash deploys. */
  const expose = process.env.CALENDAR_OAUTH_DEV_EXPOSE_TOKENS === "true";
  return NextResponse.json({
    ok: true,
    message:
      "OAuth succeeded. Tokens are **not** stored yet — next step is durable persistence (see docs/GOOGLE_CALENDAR.md).",
    userId: user.id,
    ...(expose
      ? {
          devTokens: {
            access_token: tokenJson.access_token,
            refresh_token: tokenJson.refresh_token,
            expires_in: tokenJson.expires_in,
          },
        }
      : {}),
  });
}
