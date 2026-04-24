import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import { cacheGet, cacheSet, cacheBackend } from "@/lib/cache";
import {
  calendarFreeBusyCacheKey,
  DEFAULT_TTL,
} from "@/lib/redisKeys";
import { generateSyntheticFreeBusy } from "@/lib/calendar/syntheticFreeBusy";
import type { CalendarFreeBusyPayload } from "@/lib/calendar/types";

export const runtime = "nodejs";

function rangeKey(from: string, to: string, tz: string): string {
  return encodeURIComponent(`${from}|${to}|${tz}`);
}

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId") ?? "u_omkar";
  const from = req.nextUrl.searchParams.get("from") ?? "";
  const to = req.nextUrl.searchParams.get("to") ?? "";
  const timeZone =
    req.nextUrl.searchParams.get("timeZone") ??
    process.env.CALENDAR_DEFAULT_TIMEZONE ??
    "America/Los_Angeles";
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

  if (!isAllowed(user.role, "calendar.freebusy")) {
    return NextResponse.json(
      { ok: false, error: "role not allowed for calendar.freebusy" },
      { status: 403 },
    );
  }

  if (!from || !to) {
    return NextResponse.json(
      { ok: false, error: "from and to query params are required (ISO dates)" },
      { status: 400 },
    );
  }

  const rk = rangeKey(from, to, timeZone);
  const cacheKey = calendarFreeBusyCacheKey(userId, rk);
  const cached = await cacheGet(cacheKey);
  if (cached) {
    try {
      const parsed = JSON.parse(cached) as CalendarFreeBusyPayload;
      appendAudit({
        eventType: "calendar.freebusy.synthetic",
        actor: user.id,
        detail: { cached: true, key: cacheKey, backend: cacheBackend() },
      });
      return NextResponse.json(parsed);
    } catch {
      // fall through
    }
  }

  const gen = generateSyntheticFreeBusy({
    userId,
    seed,
    from,
    to,
    timeZone,
  });

  const payload: CalendarFreeBusyPayload = {
    ok: true,
    userId: user.id,
    dataSource: "synthetic",
    timeZone,
    from,
    to,
    busy: gen.busy,
    calendarBusynessScore: gen.calendarBusynessScore,
    spoken: gen.spoken,
    screen: gen.screen,
  };

  await cacheSet(cacheKey, JSON.stringify(payload), DEFAULT_TTL.calendarFreeBusyCacheSeconds());

  appendAudit({
    eventType: "calendar.freebusy.synthetic",
    actor: user.id,
    detail: {
      busyBlocks: gen.busy.length,
      score: gen.calendarBusynessScore,
      backend: cacheBackend(),
    },
  });

  return NextResponse.json(payload);
}
