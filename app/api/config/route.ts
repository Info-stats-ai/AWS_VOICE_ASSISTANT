import { NextResponse } from "next/server";
import { cacheBackend } from "@/lib/cache";
import { isCosmoRouterApiKeyConfigured, isCosmoRouterConfigured } from "@/lib/cosmoBridge";
import { getSupergraphOperationNames } from "@/lib/supergraphOperations";
import { isDiligenceEnabled, PLANNER_PROMPT_VERSION } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  const providers = {
    bedrock: Boolean(
      process.env.AWS_ACCESS_KEY_ID || process.env.AWS_BEARER_TOKEN_BEDROCK,
    ),
    openai: Boolean(process.env.OPENAI_API_KEY),
  };

  const redisUrlConfigured = Boolean(process.env.REDIS_URL?.trim());
  const nodeEnv = process.env.NODE_ENV ?? "development";
  const redisRequiredInProd =
    process.env.REDIS_REQUIRED_IN_PRODUCTION === "true" ||
    process.env.REDIS_REQUIRED_IN_PRODUCTION === "1";

  const base: Record<string, unknown> = {
    ok: true,
    defaultProvider: process.env.LLM_PROVIDER ?? "mock",
    providersAvailable: providers,
    cacheBackend: cacheBackend(),
    vapi: {
      publicKey: process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY ?? null,
      assistantId: process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID ?? null,
    },
    guildWorkspace:
      process.env.GUILD_WORKSPACE_URL ??
      "https://app.guild.ai/users/info-stats-ai/workspaces/im_omkar/agents",
    featureFlags: {
      diligenceEnabled: isDiligenceEnabled(),
    },
    plannerPromptVersion: PLANNER_PROMPT_VERSION,
    /** Whether REDIS_URL is set (not the value). */
    redisUrlConfigured,
    /**
     * When true, treat missing Redis in production as a policy violation in your ops, not a runtime error.
     * The app still runs with in-memory cache if REDIS_URL is unset.
     */
    redisRequiredInProd,
    nodeEnv,
    /** Whether COSMO_ROUTER_URL is set for external /api/supergraph proxy (not the URL string). */
    cosmoRouterConfigured: isCosmoRouterConfigured(),
    /** Whether a server-side router API key is set (not the value). */
    cosmoRouterApiKeyConfigured: isCosmoRouterApiKeyConfigured(),
    /** Vapi / clients: list of `operationName` values accepted by POST /api/supergraph. */
    supergraphOperations: getSupergraphOperationNames(),
    /** Relative paths for Apollo Federation channel subgraphs (synthetic data). */
    channelSubgraphs: {
      facebook: "/api/subgraphs/facebook",
      whatsapp: "/api/subgraphs/whatsapp",
      sms: "/api/subgraphs/sms",
      weekend: "/api/subgraphs/weekend",
    },
    /** When Next is on :3000 and router on :3002, set COSMO_ROUTER_URL=http://127.0.0.1:3002/graphql */
    cosmoRouterLocalGraphql: "http://127.0.0.1:3002/graphql",
    calendar: {
      /** Synthetic free/busy remains default until Google tokens are persisted. */
      syntheticDefault: true,
      googleOAuthEnvReady: Boolean(
        process.env.GOOGLE_CLIENT_ID?.trim() &&
          process.env.GOOGLE_CLIENT_SECRET?.trim() &&
          process.env.GOOGLE_REDIRECT_URI?.trim(),
      ),
      defaultTimeZone: process.env.CALENDAR_DEFAULT_TIMEZONE ?? "America/Los_Angeles",
      statusPath: "/api/calendar/status",
      freeBusyPath: "/api/calendar/freebusy",
      googleOAuthStartPath: "/api/calendar/oauth/google/start",
    },
  };

  if (isDiligenceEnabled()) {
    // Dynamic imports to avoid loading these modules when diligence is off
    const { getTinyFish } = await import("@/lib/tinyfish");
    const { sensoBackend } = await import("@/lib/senso");
    const tf = getTinyFish();
    base.tinyfishBackend = tf.backend;
    base.sensoBackend = sensoBackend();
  }

  return NextResponse.json(base);
}
