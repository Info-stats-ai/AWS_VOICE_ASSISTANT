/**
 * Optional Bedrock pass to shape spoken + screen lines for friend availability.
 */

import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";

function canUseBedrock(): boolean {
  return Boolean(
    process.env.AWS_BEARER_TOKEN_BEDROCK ||
      (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY),
  );
}

export async function refineFriendRecommendationCopy(params: {
  baseSpoken: string;
  baseScreen: string;
  highlights: string[];
  languageCode: string;
}): Promise<{ spoken: string; screen: string }> {
  if (!canUseBedrock()) {
    return { spoken: params.baseSpoken, screen: params.baseScreen };
  }

  const region = process.env.AWS_REGION ?? "us-east-1";
  const modelId =
    process.env.BEDROCK_MODEL_ID ??
    "anthropic.claude-3-5-sonnet-20241022-v2:0";

  const clientOpts: ConstructorParameters<typeof BedrockRuntimeClient>[0] = {
    region,
  };
  if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
    clientOpts.credentials = {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    };
  }

  const client = new BedrockRuntimeClient(clientOpts);
  const user = `You help a voice-first weekend planner. Language: ${params.languageCode}.
Facts (do not invent real DMs or live provider delivery):
${params.highlights.join("\n")}

Rewrite for two channels:
1) SPOKEN: one or two short sentences, total <= 240 characters, natural for TTS. No markdown.
2) SCREEN: 2–4 short paragraphs, markdown allowed, calm tone. Mention that WhatsApp/Instagram/SMS insights are demo previews unless the user imported data.

Output EXACTLY in this format (including labels):
SPOKEN: ...
SCREEN: ...

Draft SPOKEN: ${params.baseSpoken}
Draft SCREEN: ${params.baseScreen}`;

  try {
    const body = {
      anthropic_version: "bedrock-2023-05-31",
      max_tokens: 500,
      messages: [{ role: "user", content: user }],
    };
    const cmd = new InvokeModelCommand({
      modelId,
      contentType: "application/json",
      accept: "application/json",
      body: new TextEncoder().encode(JSON.stringify(body)),
    });
    const res = await client.send(cmd);
    const decoded = new TextDecoder().decode(res.body);
    const parsed = JSON.parse(decoded) as { content?: { text?: string }[] };
    const text = (parsed.content?.[0]?.text ?? "").trim();
    const spokenM = text.match(/SPOKEN:\s*([\s\S]*?)(?=SCREEN:|$)/i);
    const screenM = text.match(/SCREEN:\s*([\s\S]*)$/i);
    const spoken = (spokenM?.[1] ?? params.baseSpoken).trim().replace(/\s+/g, " ");
    const screen = (screenM?.[1] ?? params.baseScreen).trim();
    if (spoken.length > 8 && spoken.length < 400 && screen.length > 8) {
      return { spoken: spoken.slice(0, 280), screen };
    }
  } catch {
    // fall through
  }
  return { spoken: params.baseSpoken, screen: params.baseScreen };
}
