import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import { buildPlaceQuery, searchPlaces } from "@/lib/localGuide";
import { buildLocalGuideSpoken } from "@/lib/spokenLocal";
import { languageByCode } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    query?: string;
    transcript?: string;
    userId?: string;
    language?: string;
    lat?: number;
    lon?: number;
  };

  const raw =
    (body.query?.trim() || body.transcript?.trim() || "").trim();
  if (!raw) {
    return NextResponse.json(
      { ok: false, error: "query or transcript is required" },
      { status: 400 },
    );
  }

  const userId = body.userId ?? "u_omkar";
  const user = getUser(userId);
  if (!user) {
    return NextResponse.json({ ok: false, error: "unknown user" }, { status: 401 });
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

  if (!isAllowed(user.role, "localguide.search")) {
    return NextResponse.json(
      { ok: false, error: "role not allowed to use local guide" },
      { status: 403 },
    );
  }

  const lang = languageByCode(body.language ?? "en");
  const placeQuery = buildPlaceQuery(raw, body.lat, body.lon);
  const { places, requestUrl, backend } = await searchPlaces(placeQuery, {
    lat: body.lat,
    lon: body.lon,
  });

  appendAudit({
    eventType: "localguide.nominatim",
    actor: user.id,
    detail: {
      q: placeQuery,
      count: places.length,
      backend,
      hasCoords: body.lat != null && body.lon != null,
      requestUrl: requestUrl.slice(0, 200),
    },
  });

  const spokenSummary = buildLocalGuideSpoken(places, lang.code);

  return NextResponse.json({
    ok: true,
    query: placeQuery,
    original: raw,
    places,
    backend,
    spokenSummary,
    language: lang.code,
  });
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    hint: "POST { query | transcript, userId?, language?, lat?, lon? }",
  });
}
