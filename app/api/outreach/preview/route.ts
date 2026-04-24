import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import { checkRateLimit } from "@/lib/rateLimit";
import { buildOutreachPreview } from "@/lib/outreach/previewEngine";
import { cacheSet, cacheBackend } from "@/lib/cache";
import { outreachSessionKey, DEFAULT_TTL } from "@/lib/redisKeys";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    userId?: string;
    planTitle?: string;
    planDescription?: string;
    contactIds?: string[];
    useRealContacts?: boolean;
    language?: string;
  };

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

  if (!isAllowed(user.role, "outreach.preview")) {
    return NextResponse.json(
      { ok: false, error: "role not allowed for outreach.preview" },
      { status: 403 },
    );
  }

  const rl = await checkRateLimit("outreach-preview", user.id);
  if (!rl.allowed) {
    appendAudit({
      eventType: "ratelimit.exceeded",
      actor: user.id,
      detail: { category: "outreach-preview" },
    });
    return NextResponse.json(
      { ok: false, error: "rate limit exceeded" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds ?? 60) } },
    );
  }

  const result = await buildOutreachPreview({
    userId,
    payload: {
      planTitle: body.planTitle,
      planDescription: body.planDescription,
      contactIds: body.contactIds,
      useRealContacts: Boolean(body.useRealContacts),
    },
    languageCode: body.language ?? "en",
  });

  const sessionId = nanoid(12);
  await cacheSet(
    outreachSessionKey(userId, sessionId),
    JSON.stringify({ preview: result, at: new Date().toISOString() }),
    DEFAULT_TTL.outreachSessionSeconds(),
  );

  appendAudit({
    eventType: "outreach.preview",
    actor: user.id,
    detail: {
      previews: result.channelPreviews.length,
      synthetic: result.syntheticContactsUsed.length,
      real: result.realContactsUsed,
      sessionId,
      backend: cacheBackend(),
    },
  });

  return NextResponse.json({
    ok: true,
    sessionId,
    spoken: result.spoken,
    screen: result.screen,
    highlights: result.highlights,
    actions: result.actions,
    dataMode: result.dataMode,
    channelPreviews: result.channelPreviews,
    syntheticContactsUsed: result.syntheticContactsUsed,
    realContactsUsed: result.realContactsUsed,
  });
}
