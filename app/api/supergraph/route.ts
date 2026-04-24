/**
 * WunderGraph Cosmo–style BFF: one HTTP entry that routes to internal "subgraphs"
 * (planner, places, friends, invites, availability — plus legacy diligence when enabled).
 *
 * Optional: set COSMO_ROUTER_URL to forward the same POST body to an external
 * graph router (real Cosmo / custom gateway) without changing the client contract.
 * See: https://cosmo-docs.wundergraph.com/overview
 */
import { NextRequest, NextResponse } from "next/server";
import { appendAudit } from "@/lib/audit";
import { isDiligenceEnabled } from "@/lib/types";
import { getCosmoRouterUrl, getCosmoRouterProxyHeaders } from "@/lib/cosmoBridge";
import { getSupergraphOperationNames } from "@/lib/supergraphOperations";

export const runtime = "nodejs";

type PlannerOpEntry = {
  path: string;
  subgraph: string;
  method?: string;
  bodyTransform?: (v: Record<string, unknown>) => Record<string, unknown>;
  /** Extra query keys for GET (beyond userId). */
  appendQuery?: (v: Record<string, unknown>, p: URLSearchParams) => void;
};

/** All supported planner operations and their routing metadata. */
const PLANNER_OPS: Record<string, PlannerOpEntry> = {
  PlanGenerate: { path: "/api/plan", subgraph: "planner" },
  PlaceSearch: { path: "/api/places", subgraph: "places" },
  FriendList: { path: "/api/friends", subgraph: "friends", method: "GET" },
  SyntheticContacts: {
    path: "/api/contacts/synthetic",
    subgraph: "contacts",
    method: "GET",
    appendQuery: (v, p) => {
      if (v.count != null) p.set("count", String(v.count));
      if (typeof v.seed === "string" && v.seed) p.set("seed", v.seed);
    },
  },
  InviteCreate: {
    path: "/api/invites",
    subgraph: "invites",
    bodyTransform: (v) => ({ ...v, action: "create" }),
  },
  InviteRespond: {
    path: "/api/invites",
    subgraph: "invites",
    bodyTransform: (v) => ({ ...v, action: "respond" }),
  },
  AvailabilityQuery: { path: "/api/availability", subgraph: "availability", method: "GET" },
  OutreachPreview: { path: "/api/outreach/preview", subgraph: "outreach" },
  OutreachSimulate: { path: "/api/outreach/simulate", subgraph: "outreach" },
  ImportPreview: { path: "/api/import/preview", subgraph: "imports" },
  CalendarStatus: {
    path: "/api/calendar/status",
    subgraph: "calendar",
    method: "GET",
  },
  CalendarFreeBusy: {
    path: "/api/calendar/freebusy",
    subgraph: "calendar",
    method: "GET",
    appendQuery: (v, p) => {
      if (typeof v.from === "string" && v.from) p.set("from", v.from);
      if (typeof v.to === "string" && v.to) p.set("to", v.to);
      if (typeof v.timeZone === "string" && v.timeZone) p.set("timeZone", v.timeZone);
      if (typeof v.seed === "string" && v.seed) p.set("seed", v.seed);
    },
  },
  FriendRecommendations: {
    path: "/api/recommendations",
    subgraph: "weekend",
    bodyTransform: (v) => ({
      userId: v.userId,
      transcript: v.transcript,
      timeZone: v.timeZone,
      language: v.language,
      blendImported: v.blendImported,
      contactCount: v.contactCount,
    }),
  },
};

/** Legacy diligence operations — only available when feature flag is on. */
const DILIGENCE_OPS: Record<
  string,
  { path: string; subgraph: string; envelopeKey: string }
> = {
  DealDive: { path: "/api/dive", subgraph: "diligence", envelopeKey: "dealDive" },
  Diligence: { path: "/api/dive", subgraph: "diligence", envelopeKey: "dealDive" },
  LocalGuide: { path: "/api/guide", subgraph: "local-guide", envelopeKey: "localGuide" },
};

function allSupportedOps(): string[] {
  return getSupergraphOperationNames();
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  let userId = "u_omkar";
  try {
    const parsed = JSON.parse(rawBody) as {
      variables?: { userId?: string };
    };
    userId = (parsed.variables?.userId as string) ?? "u_omkar";
  } catch {
    // leave default
  }

  const cosmo = getCosmoRouterUrl();
  if (cosmo) {
    let opLabel = "(forward)";
    try {
      const p = JSON.parse(rawBody) as { operationName?: string; operation?: string };
      opLabel = (p.operationName || p.operation || "forward").trim() || "forward";
    } catch {
      // ignore
    }
    appendAudit({
      eventType: "wundergraph.route",
      actor: userId,
      detail: { target: "cosmo-proxy", operation: opLabel },
    });
    const r = await fetch(cosmo, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...getCosmoRouterProxyHeaders(),
      },
      body: rawBody,
    });
    const ct = r.headers.get("content-type") ?? "application/json";
    return new NextResponse(r.body, {
      status: r.status,
      headers: { "content-type": ct },
    });
  }

  const body = (() => {
    try {
      return JSON.parse(rawBody) as {
        operationName?: string;
        operation?: string;
        variables?: Record<string, unknown>;
      };
    } catch {
      return {} as { operationName?: string; operation?: string; variables?: Record<string, unknown> };
    }
  })();

  const op = (body.operationName || body.operation || "").trim();
  const v = body.variables || {};
  userId = ((v.userId as string) || userId || "u_omkar").trim() || "u_omkar";
  const origin = req.nextUrl.origin;

  appendAudit({
    eventType: "wundergraph.route",
    actor: userId,
    detail: { operation: op || "(unspecified)" },
  });

  if (!op) {
    return NextResponse.json(
      {
        ok: false,
        error: `Missing operationName. Supported: ${allSupportedOps().join(", ")}`,
      },
      { status: 400 },
    );
  }

  // --- Planner operations ---
  const plannerOp = PLANNER_OPS[op];
  if (plannerOp) {
    const method = plannerOp.method ?? "POST";
    const isGet = method === "GET";

    let url = `${origin}${plannerOp.path}`;
    if (isGet) {
      const params = new URLSearchParams();
      if (userId) params.set("userId", userId);
      plannerOp.appendQuery?.(v, params);
      const q = params.toString();
      if (q) url += `?${q}`;
    }

    const fetchOpts: RequestInit = {
      method,
      headers: { "content-type": "application/json" },
    };

    if (!isGet) {
      const payload = plannerOp.bodyTransform ? plannerOp.bodyTransform(v) : v;
      fetchOpts.body = JSON.stringify(payload);
    }

    const r = await fetch(url, fetchOpts);
    const data = await r.json();
    return NextResponse.json(
      { data: { [op]: data }, _cosmo: { subgraph: plannerOp.subgraph } },
      { status: r.status },
    );
  }

  // --- Diligence operations (gated) ---
  const diligenceOp = DILIGENCE_OPS[op];
  if (diligenceOp) {
    if (!isDiligenceEnabled()) {
      return NextResponse.json(
        {
          ok: false,
          error: `Operation "${op}" requires diligence features to be enabled (FEATURE_DILIGENCE_ENABLED=true). Supported operations: ${allSupportedOps().join(", ")}`,
        },
        { status: 400 },
      );
    }

    const language = (v.language as string) ?? "en";
    const provider = (v.provider as string) ?? "mock";

    if (op === "LocalGuide") {
      const r = await fetch(`${origin}${diligenceOp.path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          query: (v.query as string) || (v.transcript as string) || (v.text as string),
          transcript: v.transcript as string | undefined,
          userId,
          language,
          lat: typeof v.lat === "number" ? v.lat : undefined,
          lon: typeof v.lon === "number" ? v.lon : undefined,
        }),
      });
      const data = await r.json();
      return NextResponse.json(
        { data: { [diligenceOp.envelopeKey]: data }, _cosmo: { subgraph: diligenceOp.subgraph } },
        { status: r.status },
      );
    }

    // DealDive / Diligence
    const r = await fetch(`${origin}${diligenceOp.path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        company: (v.company as string) || (v.name as string) || (v.ticker as string),
        userId,
        language,
        provider: provider as "bedrock" | "openai" | "mock",
      }),
    });
    const data = await r.json();
    return NextResponse.json(
      { data: { [diligenceOp.envelopeKey]: data }, _cosmo: { subgraph: diligenceOp.subgraph } },
      { status: r.status },
    );
  }

  // --- Unknown operation ---
  return NextResponse.json(
    {
      ok: false,
      error: `Unknown operation: "${op}". Supported: ${allSupportedOps().join(", ")}`,
    },
    { status: 400 },
  );
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    wundergraph:
      "Cosmo-style BFF. POST { operationName, variables } to route operations. Set COSMO_ROUTER_URL to forward the same body to an external router. Docs: https://cosmo-docs.wundergraph.com/overview",
    supportedOperations: allSupportedOps(),
    cosmoProxyConfigured: getCosmoRouterUrl() != null,
    example: {
      operationName: "PlanGenerate",
      variables: { transcript: "my plans fell through, suggest something fun", userId: "u_omkar" },
    },
  });
}
