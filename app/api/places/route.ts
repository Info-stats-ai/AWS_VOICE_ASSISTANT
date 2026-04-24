import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import { searchPlaces } from "@/lib/localGuide";
import { buildLocalGuideSpoken } from "@/lib/spokenLocal";
import { cacheGet, cacheSet, cacheBackend } from "@/lib/cache";
import { languageByCode } from "@/lib/types";
import { checkRateLimit } from "@/lib/rateLimit";
import { placesCacheKey } from "@/lib/redisKeys";

export const runtime = "nodejs";

const PLACE_CACHE_TTL_SECONDS = parseInt(
  process.env.PLACE_CACHE_TTL_SECONDS ?? "3600",
  10,
);

function queryHash(query: string, lat?: number, lon?: number): string {
  const raw = `${query}|${lat ?? ""}|${lon ?? ""}`;
  return createHash("sha256").update(raw).digest("hex").slice(0, 16);
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    query?: string;
    userId?: string;
    lat?: number;
    lon?: number;
    language?: string;
  };

  const query = (body.query ?? "").trim();
  if (!query) {
    return NextResponse.json(
      { ok: false, error: "query is required" },
      { status: 400 },
    );
  }

  const userId = body.userId ?? "u_omkar";
  const user = getUser(userId);
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "unknown user" },
      { status: 401 },
    );
  }

  appendAudit({
    eventType: "auth.verify",
    actor: user.id,
    detail: { name: user.name, role: user.role, email: user.email },
  });

  appendAudit({
    eventType: "policy.check",
    actor: user.id,
    detail: { role: user.role, allowed: allowedTools(user.role) },
  });

  if (!isAllowed(user.role, "places.search")) {
    return NextResponse.json(
      { ok: false, error: `role '${user.role}' not allowed to use 'places.search'` },
      { status: 403 },
    );
  }

  const lang = languageByCode(body.language ?? "en");

  // --- Rate limit check ---
  const rateResult = await checkRateLimit("place-search", user.id);
  if (!rateResult.allowed) {
    appendAudit({
      eventType: "ratelimit.exceeded",
      actor: user.id,
      detail: { category: "place-search", retryAfterSeconds: rateResult.retryAfterSeconds },
    });
    return NextResponse.json(
      { ok: false, error: "rate limit exceeded" },
      {
        status: 429,
        headers: { "Retry-After": String(rateResult.retryAfterSeconds ?? 60) },
      },
    );
  }

  // --- Cache check ---
  const cacheKey = placesCacheKey(queryHash(query, body.lat, body.lon));
  const cached = await cacheGet(cacheKey);
  if (cached) {
    const payload = JSON.parse(cached) as {
      places: Awaited<ReturnType<typeof searchPlaces>>["places"];
      backend: string;
      spokenSummary: string;
    };
    appendAudit({
      eventType: "places.search",
      actor: user.id,
      detail: { query, cached: true, backend: cacheBackend(), count: payload.places.length },
    });
    return NextResponse.json({
      ok: true,
      query,
      places: payload.places,
      backend: payload.backend,
      spokenSummary: payload.spokenSummary,
      cached: true,
    });
  }

  // --- Search places ---
  const { places, backend } = await searchPlaces(query, {
    lat: body.lat,
    lon: body.lon,
  });

  const spokenSummary = buildLocalGuideSpoken(places, lang.code);

  // --- Cache result ---
  const cachePayload = JSON.stringify({ places, backend, spokenSummary });
  await cacheSet(cacheKey, cachePayload, PLACE_CACHE_TTL_SECONDS);

  appendAudit({
    eventType: "places.search",
    actor: user.id,
    detail: {
      query,
      cached: false,
      backend,
      count: places.length,
      hasCoords: body.lat != null && body.lon != null,
      cacheKey,
      ttl: PLACE_CACHE_TTL_SECONDS,
    },
  });

  return NextResponse.json({
    ok: true,
    query,
    places,
    backend,
    spokenSummary,
    cached: false,
  });
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    hint: "POST { query, userId?, lat?, lon?, language? }",
  });
}
