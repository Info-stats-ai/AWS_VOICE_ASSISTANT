/**
 * Weekend Planner — LLM-backed plan generation engine.
 *
 * Repurposes the provider-switching infrastructure from llm.ts for
 * planner-oriented structured output (Plan JSON instead of diligence memos).
 */

import { z } from "zod/v4";
import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";
import OpenAI from "openai";
import { nanoid } from "nanoid";
import { LLMProvider, PLANNER_PROMPT_VERSION } from "@/lib/types";

// ─── Zod Schemas ──────────────────────────────────────────────────────

export const ActivitySchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  description: z.string(),
  category: z.enum([
    "food", "drink", "outdoors", "shopping", "entertainment",
    "culture", "wellness", "social", "other",
  ]),
  durationMinutes: z.number().int().min(15).max(480),
  placeQuery: z.string().optional(),
  placeId: z.string().optional(),
});

export const PlanSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().max(1000),
  mode: z.enum(["solo", "group"]),
  activities: z.array(ActivitySchema).min(1).max(10),
  participantCount: z.number().int().min(1).optional(),
  inviteIds: z.array(z.string()).optional(),
  createdAt: z.string().datetime(),
  userId: z.string(),
  language: z.string().default("en"),
});

export type Plan = z.infer<typeof PlanSchema>;
export type Activity = z.infer<typeof ActivitySchema>;

// ─── Serialization ────────────────────────────────────────────────────

export function serializePlan(plan: Plan): string {
  return JSON.stringify(PlanSchema.parse(plan));
}

export function parsePlan(json: string): Plan {
  return PlanSchema.parse(JSON.parse(json));
}

// ─── Input Types ──────────────────────────────────────────────────────

export type PlannerInput = {
  transcript: string;
  userId: string;
  mode: "solo" | "group";
  participantCount?: number;
  friendNames?: string[];
  lat?: number;
  lon?: number;
  language: { code: string; label: string };
};

// ─── Planner System Prompt ────────────────────────────────────────────

function plannerSystemPrompt(language?: { code: string; label: string }): string {
  const langSuffix =
    language && language.code !== "en"
      ? `\n\nIMPORTANT LANGUAGE INSTRUCTION:\n- Write ALL user-facing string values (title, description, activities[].title, activities[].description) in ${language.label} (${language.code}).\n- JSON keys MUST remain in English.\n- placeQuery values should remain in the local language for best Nominatim results.`
      : "";

  return `You are Weekend Planner, a friendly AI that helps people recover their weekend
when plans fall through. Generate structured, actionable plan suggestions.

ALWAYS respond with ONLY a valid JSON object matching this schema:
{
  "title": string (catchy, max 100 chars),
  "description": string (1-2 sentences, max 300 chars),
  "mode": "solo" | "group",
  "activities": [
    {
      "id": string (short unique id),
      "title": string,
      "description": string (1 sentence),
      "category": "food"|"drink"|"outdoors"|"shopping"|"entertainment"|"culture"|"wellness"|"social"|"other",
      "durationMinutes": number (15-480),
      "placeQuery": string (Nominatim search query for this activity)
    }
  ]
}

Rules:
- Generate 2-5 activities that form a coherent plan
- If mode is "group", suggest activities suitable for the participant count
- placeQuery should be a concise search term for OpenStreetMap (e.g., "cafe", "park", "bookstore")
- Keep tone warm and encouraging — the user's plans just fell through
- Activities should be practical and immediately actionable
- Time estimates should be realistic${langSuffix}`;
}

function buildPlannerUserPrompt(input: PlannerInput): string {
  const parts: string[] = [`User says: "${input.transcript}"`];
  parts.push(`Mode: ${input.mode}`);
  if (input.mode === "group" && input.participantCount) {
    parts.push(`Participants: ${input.participantCount}`);
  }
  if (input.friendNames?.length) {
    parts.push(`Friends: ${input.friendNames.join(", ")}`);
  }
  if (input.lat != null && input.lon != null) {
    parts.push(`Location: ${input.lat.toFixed(4)}, ${input.lon.toFixed(4)}`);
  }
  parts.push(`Language: ${input.language.label} (${input.language.code})`);
  parts.push(
    "\nGenerate a weekend plan as JSON. Do not wrap in markdown fences. Do not include any commentary.",
  );
  return parts.join("\n");
}

// ─── LLM Provider Invocations (planner-specific) ─────────────────────

async function invokePlannerBedrock(
  prompt: string,
  language?: { code: string; label: string },
): Promise<{ text: string; modelId: string }> {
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
  const body = {
    anthropic_version: "bedrock-2023-05-31",
    max_tokens: 1500,
    system: plannerSystemPrompt(language),
    messages: [{ role: "user", content: prompt }],
  };

  const cmd = new InvokeModelCommand({
    modelId,
    contentType: "application/json",
    accept: "application/json",
    body: new TextEncoder().encode(JSON.stringify(body)),
  });

  const res = await client.send(cmd);
  const decoded = new TextDecoder().decode(res.body);
  const parsed = JSON.parse(decoded) as {
    content?: { text?: string }[];
  };
  const text = parsed.content?.[0]?.text ?? "";
  return { text, modelId };
}

async function invokePlannerOpenAI(
  prompt: string,
  language?: { code: string; label: string },
): Promise<{ text: string; modelId: string }> {
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  const res = await client.chat.completions.create({
    model,
    temperature: 0.7,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: plannerSystemPrompt(language) },
      { role: "user", content: prompt },
    ],
  });
  const text = res.choices[0]?.message?.content ?? "";
  return { text, modelId: model };
}

// ─── Mock Plan Generator ──────────────────────────────────────────────

const MOCK_PLANS: Record<
  string,
  {
    title: string;
    description: string;
    activities: {
      title: string;
      description: string;
      category: Activity["category"];
      durationMinutes: number;
      placeQuery: string;
    }[];
  }
> = {
  en: {
    title: "Chill Weekend Recovery",
    description: "A relaxed plan to turn your weekend around with good food, fresh air, and a little culture.",
    activities: [
      {
        title: "Brunch at a local cafe",
        description: "Start the day with a hearty brunch and great coffee.",
        category: "food",
        durationMinutes: 60,
        placeQuery: "brunch cafe",
      },
      {
        title: "Walk in the park",
        description: "Enjoy some fresh air and sunshine at a nearby park.",
        category: "outdoors",
        durationMinutes: 45,
        placeQuery: "park",
      },
      {
        title: "Browse a bookstore",
        description: "Get lost in the shelves of a cozy independent bookstore.",
        category: "culture",
        durationMinutes: 40,
        placeQuery: "bookstore",
      },
    ],
  },
  es: {
    title: "Fin de semana relajado",
    description: "Un plan tranquilo para recuperar tu fin de semana con buena comida y aire fresco.",
    activities: [
      {
        title: "Brunch en un café local",
        description: "Empieza el día con un buen brunch y café.",
        category: "food",
        durationMinutes: 60,
        placeQuery: "café brunch",
      },
      {
        title: "Paseo por el parque",
        description: "Disfruta del aire libre en un parque cercano.",
        category: "outdoors",
        durationMinutes: 45,
        placeQuery: "parque",
      },
      {
        title: "Visitar una librería",
        description: "Explora los estantes de una librería acogedora.",
        category: "culture",
        durationMinutes: 40,
        placeQuery: "librería",
      },
    ],
  },
  fr: {
    title: "Week-end de rattrapage",
    description: "Un plan détendu pour sauver votre week-end avec de la bonne cuisine et du grand air.",
    activities: [
      {
        title: "Brunch dans un café",
        description: "Commencez la journée avec un bon brunch et un café.",
        category: "food",
        durationMinutes: 60,
        placeQuery: "café brunch",
      },
      {
        title: "Promenade au parc",
        description: "Profitez du plein air dans un parc à proximité.",
        category: "outdoors",
        durationMinutes: 45,
        placeQuery: "parc",
      },
      {
        title: "Flâner dans une librairie",
        description: "Perdez-vous dans les rayons d'une librairie indépendante.",
        category: "culture",
        durationMinutes: 40,
        placeQuery: "librairie",
      },
    ],
  },
  de: {
    title: "Entspanntes Wochenende",
    description: "Ein lockerer Plan, um dein Wochenende mit gutem Essen und frischer Luft zu retten.",
    activities: [
      {
        title: "Brunch im Café",
        description: "Starte den Tag mit einem herzhaften Brunch.",
        category: "food",
        durationMinutes: 60,
        placeQuery: "Café Brunch",
      },
      {
        title: "Spaziergang im Park",
        description: "Genieße frische Luft in einem nahegelegenen Park.",
        category: "outdoors",
        durationMinutes: 45,
        placeQuery: "Park",
      },
      {
        title: "Buchhandlung erkunden",
        description: "Stöbere in einer gemütlichen Buchhandlung.",
        category: "culture",
        durationMinutes: 40,
        placeQuery: "Buchhandlung",
      },
    ],
  },
  hi: {
    title: "आरामदायक सप्ताहांत",
    description: "अच्छे खाने और ताज़ी हवा के साथ अपने सप्ताहांत को बचाने का एक शानदार प्लान।",
    activities: [
      {
        title: "कैफ़े में ब्रंच",
        description: "एक अच्छे ब्रंच और कॉफ़ी के साथ दिन की शुरुआत करें।",
        category: "food",
        durationMinutes: 60,
        placeQuery: "cafe",
      },
      {
        title: "पार्क में सैर",
        description: "पास के पार्क में ताज़ी हवा का आनंद लें।",
        category: "outdoors",
        durationMinutes: 45,
        placeQuery: "park",
      },
      {
        title: "किताबों की दुकान",
        description: "एक आरामदायक किताबों की दुकान में खो जाएं।",
        category: "culture",
        durationMinutes: 40,
        placeQuery: "bookstore",
      },
    ],
  },
};

function buildMockPlan(input: PlannerInput): Plan {
  const langCode = input.language.code;
  const template = MOCK_PLANS[langCode] ?? MOCK_PLANS.en;
  const now = new Date().toISOString();

  const activities: Activity[] = template.activities.map((a) => ({
    id: nanoid(10),
    title: a.title,
    description: a.description,
    category: a.category,
    durationMinutes: a.durationMinutes,
    placeQuery: a.placeQuery,
  }));

  // Adjust for group mode
  if (input.mode === "group" && activities.length > 0) {
    activities[0] = {
      ...activities[0],
      category: "social",
    };
  }

  return {
    id: nanoid(12),
    title: template.title,
    description: template.description,
    mode: input.mode,
    activities,
    participantCount:
      input.mode === "group"
        ? input.participantCount ?? (input.friendNames?.length ?? 1) + 1
        : undefined,
    inviteIds: undefined,
    createdAt: now,
    userId: input.userId,
    language: langCode,
  };
}

// ─── Plan Generation ──────────────────────────────────────────────────

function parseLLMPlanOutput(
  raw: string,
  input: PlannerInput,
): Plan | null {
  try {
    const cleaned = raw
      .trim()
      .replace(/^```(?:json)?/i, "")
      .replace(/```$/, "")
      .trim();
    const obj = JSON.parse(cleaned);
    const now = new Date().toISOString();

    // Ensure each activity has an id
    const activities = Array.isArray(obj.activities)
      ? obj.activities.map((a: Record<string, unknown>) => ({
          ...a,
          id: a.id ?? nanoid(10),
        }))
      : [];

    const plan: Plan = {
      id: nanoid(12),
      title: String(obj.title ?? "Weekend Plan").slice(0, 200),
      description: String(obj.description ?? "").slice(0, 1000),
      mode: input.mode,
      activities,
      participantCount:
        input.mode === "group"
          ? input.participantCount ?? (input.friendNames?.length ?? 1) + 1
          : undefined,
      inviteIds: undefined,
      createdAt: now,
      userId: input.userId,
      language: input.language.code,
    };

    // Validate through Zod — throws if invalid
    return PlanSchema.parse(plan);
  } catch {
    return null;
  }
}

export async function generatePlan(
  input: PlannerInput,
  provider: LLMProvider,
): Promise<{
  plan: Plan;
  modelUsed: string;
  provider: LLMProvider;
}> {
  const prompt = buildPlannerUserPrompt(input);

  let text = "";
  let modelUsed = "";
  let used: LLMProvider = provider;

  // If provider is mock or no credentials, go straight to mock
  if (provider === "mock") {
    const plan = buildMockPlan(input);
    return {
      plan,
      modelUsed: `mock-planner-${PLANNER_PROMPT_VERSION}-${input.language.code}`,
      provider: "mock",
    };
  }

  try {
    if (provider === "bedrock") {
      if (
        !process.env.AWS_ACCESS_KEY_ID &&
        !process.env.AWS_BEARER_TOKEN_BEDROCK
      ) {
        throw new Error("no-bedrock-credentials");
      }
      const r = await invokePlannerBedrock(prompt, input.language);
      text = r.text;
      modelUsed = r.modelId;
    } else if (provider === "openai") {
      if (!process.env.OPENAI_API_KEY) throw new Error("no-openai-key");
      const r = await invokePlannerOpenAI(prompt, input.language);
      text = r.text;
      modelUsed = r.modelId;
    } else {
      // Unknown provider — fall back to mock
      const plan = buildMockPlan(input);
      return {
        plan,
        modelUsed: `mock-planner-${PLANNER_PROMPT_VERSION}-${input.language.code}`,
        provider: "mock",
      };
    }
  } catch {
    // LLM invocation failed — fall back to mock
    const plan = buildMockPlan(input);
    return {
      plan,
      modelUsed: `mock-planner-${PLANNER_PROMPT_VERSION}-${input.language.code}`,
      provider: "mock",
    };
  }

  // Parse LLM output, fall back to mock on parse failure
  const parsed = parseLLMPlanOutput(text, input);
  if (parsed) {
    return { plan: parsed, modelUsed, provider: used };
  }

  const plan = buildMockPlan(input);
  return {
    plan,
    modelUsed: `mock-planner-${PLANNER_PROMPT_VERSION}-${input.language.code}`,
    provider: "mock",
  };
}

// ─── Spoken Plan Summary ──────────────────────────────────────────────

const SPOKEN_INTRO: Record<string, (title: string, n: number) => string> = {
  en: (t, n) => `Here's your plan: ${t}. I've lined up ${n} activities for you. `,
  es: (t, n) => `Aquí está tu plan: ${t}. He preparado ${n} actividades. `,
  fr: (t, n) => `Voici ton plan : ${t}. J'ai préparé ${n} activités. `,
  de: (t, n) => `Hier ist dein Plan: ${t}. Ich habe ${n} Aktivitäten vorbereitet. `,
  pt: (t, n) => `Aqui está o seu plano: ${t}. Preparei ${n} atividades. `,
  hi: (t, n) => `यह रहा आपका प्लान: ${t}। मैंने ${n} गतिविधियाँ तैयार की हैं। `,
  zh: (t, n) => `这是你的计划：${t}。我为你安排了${n}个活动。`,
  ja: (t, n) => `プランはこちら：${t}。${n}つのアクティビティを用意しました。`,
  ko: (t, n) => `계획이 준비됐어요: ${t}. ${n}개의 활동을 준비했습니다. `,
  ar: (t, n) => `إليك خطتك: ${t}. جهزت لك ${n} أنشطة. `,
};

const SPOKEN_FIRST: Record<string, string> = {
  en: "First up",
  es: "Primero",
  fr: "D'abord",
  de: "Zuerst",
  pt: "Primeiro",
  hi: "सबसे पहले",
  zh: "首先",
  ja: "まず",
  ko: "먼저",
  ar: "أولاً",
};

const SPOKEN_DURATION: Record<string, (m: number) => string> = {
  en: (m) => `about ${m} minutes`,
  es: (m) => `unos ${m} minutos`,
  fr: (m) => `environ ${m} minutes`,
  de: (m) => `etwa ${m} Minuten`,
  pt: (m) => `cerca de ${m} minutos`,
  hi: (m) => `लगभग ${m} मिनट`,
  zh: (m) => `大约${m}分钟`,
  ja: (m) => `約${m}分`,
  ko: (m) => `약 ${m}분`,
  ar: (m) => `حوالي ${m} دقيقة`,
};

export function spokenPlanSummary(plan: Plan, langCode: string): string {
  const intro = (SPOKEN_INTRO[langCode] ?? SPOKEN_INTRO.en)(
    plan.title,
    plan.activities.length,
  );

  if (plan.activities.length === 0) return intro;

  const first = plan.activities[0];
  const firstLabel = (SPOKEN_FIRST[langCode] ?? SPOKEN_FIRST.en);
  const duration = (SPOKEN_DURATION[langCode] ?? SPOKEN_DURATION.en)(
    first.durationMinutes,
  );

  return `${intro}${firstLabel}: ${first.title} — ${first.description} ${duration}.`;
}
