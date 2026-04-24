import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { getUser, savePlan } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { cacheBackend, cacheGet, cacheSet } from "@/lib/cache";
import { isAllowed, allowedTools } from "@/lib/policy";
import { generatePlan, spokenPlanSummary, serializePlan } from "@/lib/planner";
import type { Plan } from "@/lib/planner";
import { searchPlaces } from "@/lib/localGuide";
import { LLMProvider, languageByCode, LocalPlace } from "@/lib/types";
import { checkRateLimit } from "@/lib/rateLimit";
import { planCacheKey } from "@/lib/redisKeys";

export const runtime = "nodejs";

const PLAN_CACHE_TTL_SECONDS = parseInt(
  process.env.PLAN_CACHE_TTL_SECONDS ?? "86400",
  10,
);

function pickProvider(req: NextRequest): LLMProvider {
  const q = req.nextUrl.searchParams.get("provider");
  const p = (q ?? process.env.LLM_PROVIDER ?? "mock").toLowerCase();
  if (p === "bedrock" || p === "openai" || p === "mock") return p;
  return "mock";
}

function hashKey(transcript: string, mode: string, langCode: string): string {
  return createHash("sha256")
    .update(`${transcript}|${mode}|${langCode}`)
    .digest("hex")
    .slice(0, 16);
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    transcript?: string;
    userId?: string;
    mode?: "solo" | "group";
    friendIds?: string[];
    language?: string;
    lat?: number;
    lon?: number;
    provider?: LLMProvider;
  };

  const transcript = (body.transcript ?? "").trim();
  if (!transcript) {
    return NextResponse.json(
      { ok: false, error: "transcript is required" },
      { status: 400 },
    );
  }

  const userId = body.userId ?? "u_omkar";
  const providerRequested: LLMProvider =
    body.provider ?? pickProvider(req) ?? "mock";
  const language = languageByCode(body.language ?? "en");
  const mode = body.mode ?? "solo";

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

  if (!isAllowed(user.role, "planner.generate")) {
    return NextResponse.json(
      {
        ok: false,
        error: `role '${user.role}' not allowed to use 'planner.generate'`,
      },
      { status: 403 },
    );
  }

  // --- Rate limit check ---
  const rateResult = await checkRateLimit("plan-generate", user.id);
  if (!rateResult.allowed) {
    appendAudit({
      eventType: "ratelimit.exceeded",
      actor: user.id,
      detail: { category: "plan-generate", retryAfterSeconds: rateResult.retryAfterSeconds },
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
  const cacheKey = planCacheKey(hashKey(transcript, mode, language.code));
  const cached = await cacheGet(cacheKey);
  if (cached) {
    const payload = JSON.parse(cached) as {
      plan: Plan;
      places: Record<string, LocalPlace[]>;
      spokenSummary: string;
    };
    appendAudit({
      eventType: "planner.cache.hit",
      actor: user.id,
      detail: { key: cacheKey, backend: cacheBackend() },
    });
    return NextResponse.json({
      ok: true,
      plan: payload.plan,
      places: payload.places,
      cached: true,
      spokenSummary: payload.spokenSummary,
    });
  }

  // --- Generate plan ---
  const { plan, modelUsed, provider: providerUsed } = await generatePlan(
    {
      transcript,
      userId: user.id,
      mode,
      participantCount:
        mode === "group"
          ? (body.friendIds?.length ?? 0) + 1
          : undefined,
      friendNames: undefined, // resolved from friendIds in a future task
      lat: body.lat,
      lon: body.lon,
      language: { code: language.code, label: language.label },
    },
    providerRequested,
  );

  appendAudit({
    eventType: "planner.generate",
    actor: user.id,
    detail: {
      planId: plan.id,
      provider: providerUsed,
      modelUsed,
      mode,
      activityCount: plan.activities.length,
      language: language.code,
    },
  });

  // --- Search places for each activity with a placeQuery ---
  const places: Record<string, LocalPlace[]> = {};
  for (const activity of plan.activities) {
    if (activity.placeQuery) {
      const { places: results } = await searchPlaces(activity.placeQuery, {
        lat: body.lat,
        lon: body.lon,
      });
      places[activity.id] = results;
    }
  }

  // --- Spoken summary ---
  const spokenSummary = spokenPlanSummary(plan, language.code);

  // --- Cache result ---
  const cachePayload = JSON.stringify({ plan, places, spokenSummary });
  await cacheSet(cacheKey, cachePayload, PLAN_CACHE_TTL_SECONDS);
  appendAudit({
    eventType: "planner.cache.write",
    actor: user.id,
    detail: {
      key: cacheKey,
      ttl: PLAN_CACHE_TTL_SECONDS,
      backend: cacheBackend(),
    },
  });

  // --- Save plan to DB ---
  savePlan({
    id: plan.id,
    userId: user.id,
    title: plan.title,
    description: plan.description,
    mode: plan.mode,
    planJson: serializePlan(plan),
    participantCount: plan.participantCount ?? 1,
    language: plan.language,
    createdAt: plan.createdAt,
  });

  return NextResponse.json({
    ok: true,
    plan,
    places,
    cached: false,
    spokenSummary,
  });
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    hint: "POST { transcript, userId?, mode?, friendIds?, language?, lat?, lon?, provider? }",
  });
}
