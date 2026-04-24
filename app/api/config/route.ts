import { NextResponse } from "next/server";
import { cacheBackend } from "@/lib/cache";
import { getTinyFish } from "@/lib/tinyfish";
import { sensoBackend } from "@/lib/senso";

export const runtime = "nodejs";

export async function GET() {
  const tf = getTinyFish();
  const providers = {
    bedrock: Boolean(
      process.env.AWS_ACCESS_KEY_ID || process.env.AWS_BEARER_TOKEN_BEDROCK,
    ),
    openai: Boolean(process.env.OPENAI_API_KEY),
  };
  return NextResponse.json({
    ok: true,
    defaultProvider: process.env.LLM_PROVIDER ?? "mock",
    providersAvailable: providers,
    cacheBackend: cacheBackend(),
    tinyfishBackend: tf.backend,
    sensoBackend: sensoBackend(),
    vapi: {
      publicKey: process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY ?? null,
      assistantId: process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID ?? null,
    },
    guildWorkspace:
      process.env.GUILD_WORKSPACE_URL ??
      "https://app.guild.ai/users/info-stats-ai/workspaces/im_omkar/agents",
  });
}
