/**
 * Optional Bedrock pass to tighten the spoken line. Falls back to base string on any error.
 * Does not call external social APIs.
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

export async function refineSpokenLine(params: {
  baseSpoken: string;
  screenSummary: string;
  languageCode: string;
}): Promise<string> {
  if (!canUseBedrock()) return params.baseSpoken;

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
  const user = `Rewrite for voice readout only. Max 220 characters. Language: ${params.languageCode}.
Context summary: ${params.screenSummary}
Draft: ${params.baseSpoken}
Return ONLY the rewritten sentence, no quotes.`;

  try {
    const body = {
      anthropic_version: "bedrock-2023-05-31",
      max_tokens: 120,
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
    const text = (parsed.content?.[0]?.text ?? "").trim().replace(/\s+/g, " ");
    if (text.length > 10 && text.length < 400) return text.slice(0, 280);
  } catch {
    // fall through
  }
  return params.baseSpoken;
}
