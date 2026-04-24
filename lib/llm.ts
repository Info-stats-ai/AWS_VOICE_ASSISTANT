import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";
import OpenAI from "openai";
import { DealMemo, LLMProvider, ResearchBundle } from "./types";

export type LLMInput = {
  companyName: string;
  firmNotes: { author: string; note: string; date: string }[];
  bundle: ResearchBundle;
  targetLanguage?: { code: string; label: string };
};

export type LLMMemoOutput = Omit<
  DealMemo,
  | "id"
  | "companyId"
  | "userId"
  | "createdAt"
  | "modelUsed"
  | "provider"
  | "promptVersion"
>;

function systemPrompt(targetLanguage?: { code: string; label: string }): string {
  const langInstruction =
    targetLanguage && targetLanguage.code !== "en"
      ? `\n\nIMPORTANT LANGUAGE INSTRUCTION:\n- Write ALL user-facing string values (tlDr, summary, positives[], risks[], firmContext, competitors[]) in ${targetLanguage.label} (${targetLanguage.code}).\n- The JSON keys themselves MUST remain in English.\n- The "recommendation" value MUST remain exactly one of "Pursue" | "Deeper diligence" | "Pass" | "Watch" (English).\n- The "sources" titles may remain in their original language if that's how they appear on the source pages.`
      : "";

  return `You are DealDive, an AI diligence analyst for a venture capital firm.
Your job is to turn live web research and the firm's private notes into a structured,
cited first-pass diligence memo in JSON.

ALWAYS respond with ONLY a valid JSON object matching this schema:
{
  "tlDr": string (one sentence, max 220 chars, suitable for a voice readout),
  "summary": string (2-4 sentences),
  "positives": string[] (exactly 3 concise bullets),
  "risks": string[] (exactly 3 concise bullets),
  "competitors": string[] (2-5 names),
  "firmContext": string (1-2 sentences referencing the firm's prior notes, or empty string),
  "recommendation": "Pursue" | "Deeper diligence" | "Pass" | "Watch",
  "sources": [{ "title": string, "url": string }]
}

Rules:
- Base every factual claim on the provided research bundle or firm notes. No invented facts.
- If a fact is uncertain, say so.
- Keep tone professional and concise — this will be read aloud to a senior partner.
- Sources must come from the bundle's searchResults and fetchedPages.${langInstruction}`;
}

function buildUserPrompt(input: LLMInput): string {
  const notes = input.firmNotes.length
    ? input.firmNotes
        .map((n) => `- ${n.author} (${n.date}): ${n.note}`)
        .join("\n")
    : "(no prior firm notes)";

  const search = input.bundle.searchResults
    .map((s, i) => `[S${i + 1}] ${s.title} — ${s.url}\n    ${s.snippet}`)
    .join("\n");

  const fetched = input.bundle.fetchedPages
    .map(
      (p, i) =>
        `[P${i + 1}] ${p.title} — ${p.url}\n    ${p.content.slice(0, 700)}`,
    )
    .join("\n");

  const signals = Object.entries(input.bundle.signals)
    .map(([k, v]) => `- ${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
    .join("\n");

  return `Company: ${input.companyName}

=== FIRM NOTES (private memory) ===
${notes}

=== LIVE WEB SEARCH RESULTS ===
${search}

=== FETCHED PAGES ===
${fetched}

=== EXTRACTED SIGNALS ===
${signals}

Write the diligence memo as JSON. Do not wrap in markdown fences. Do not include any commentary.`;
}

function parseMemo(raw: string): LLMMemoOutput {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  const obj = JSON.parse(cleaned);
  return {
    tlDr: String(obj.tlDr ?? "").slice(0, 240),
    summary: String(obj.summary ?? ""),
    positives: Array.isArray(obj.positives) ? obj.positives.map(String) : [],
    risks: Array.isArray(obj.risks) ? obj.risks.map(String) : [],
    competitors: Array.isArray(obj.competitors)
      ? obj.competitors.map(String)
      : [],
    firmContext: String(obj.firmContext ?? ""),
    recommendation: (["Pursue", "Deeper diligence", "Pass", "Watch"].includes(
      obj.recommendation,
    )
      ? obj.recommendation
      : "Deeper diligence") as LLMMemoOutput["recommendation"],
    sources: Array.isArray(obj.sources)
      ? obj.sources.map((s: { title?: string; url?: string }) => ({
          title: String(s?.title ?? ""),
          url: String(s?.url ?? ""),
        }))
      : [],
  };
}

async function invokeBedrock(
  prompt: string,
  targetLanguage?: { code: string; label: string },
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
    system: systemPrompt(targetLanguage),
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

async function invokeOpenAI(
  prompt: string,
  targetLanguage?: { code: string; label: string },
): Promise<{ text: string; modelId: string }> {
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  const res = await client.chat.completions.create({
    model,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt(targetLanguage) },
      { role: "user", content: prompt },
    ],
  });
  const text = res.choices[0]?.message?.content ?? "";
  return { text, modelId: model };
}

// Template strings per language for the mock-mode memo. Only the parts that
// are stable across companies are translated; company/signal values are
// passed through as-is (which is how real LLM translation would generally
// keep proper nouns).
const MOCK_TEMPLATES: Record<
  string,
  {
    tlDr: (co: string, funding: string) => string;
    summary: (co: string, product: string, news: string) => string;
    risks: string[];
    firmContextPrefix: string;
    noFirmNotes: string;
    fallbacks: { funding: string; product: string; team: string; recentNews: string };
  }
> = {
  en: {
    tlDr: (co, f) =>
      `${co} shows strong momentum with ${f}; worth deeper diligence given competitive AI landscape.`,
    summary: (co, p, n) =>
      `${co} is currently positioned as a leading player in its category. ${p} Recent momentum signals include ${n}.`,
    risks: [
      "Intense competitive pressure in the category",
      "Margin / unit-economics visibility is limited",
      "Category regulatory and legal overhang",
    ],
    firmContextPrefix: "Firm context",
    noFirmNotes: "No prior firm notes on this company.",
    fallbacks: {
      funding: "recent funding",
      product: "Strong product momentum",
      team: "Talent density in core team",
      recentNews: "continued product shipping",
    },
  },
  es: {
    tlDr: (co, f) =>
      `${co} muestra fuerte impulso con ${f}; merece diligencia más profunda dado el panorama competitivo de IA.`,
    summary: (co, p, n) =>
      `${co} actualmente está posicionada como líder en su categoría. ${p} Las señales recientes incluyen ${n}.`,
    risks: [
      "Presión competitiva intensa en la categoría",
      "Visibilidad limitada de márgenes y economía unitaria",
      "Exposición regulatoria y legal de la categoría",
    ],
    firmContextPrefix: "Contexto de la firma",
    noFirmNotes: "No hay notas previas de la firma sobre esta empresa.",
    fallbacks: {
      funding: "financiamiento reciente",
      product: "Fuerte impulso de producto",
      team: "Alta densidad de talento",
      recentNews: "envío continuo de producto",
    },
  },
  fr: {
    tlDr: (co, f) =>
      `${co} montre une forte dynamique avec ${f}; mérite une diligence approfondie dans un paysage IA concurrentiel.`,
    summary: (co, p, n) =>
      `${co} est actuellement positionnée comme un acteur de premier plan dans sa catégorie. ${p} Les signaux récents incluent ${n}.`,
    risks: [
      "Forte pression concurrentielle dans la catégorie",
      "Visibilité limitée sur les marges et l'économie unitaire",
      "Risques réglementaires et juridiques de la catégorie",
    ],
    firmContextPrefix: "Contexte du fonds",
    noFirmNotes: "Pas de notes antérieures du fonds sur cette entreprise.",
    fallbacks: {
      funding: "financement récent",
      product: "Forte dynamique produit",
      team: "Forte densité de talent",
      recentNews: "livraison produit continue",
    },
  },
  hi: {
    tlDr: (co, f) =>
      `${co} में ${f} के साथ मज़बूत गति दिख रही है; प्रतिस्पर्धी AI परिदृश्य को देखते हुए गहरी ड्यू डिलिजेंस ज़रूरी है।`,
    summary: (co, p, n) =>
      `${co} वर्तमान में अपनी श्रेणी में अग्रणी है। ${p} हाल के संकेतों में ${n} शामिल हैं।`,
    risks: [
      "श्रेणी में तीव्र प्रतिस्पर्धी दबाव",
      "मार्जिन और यूनिट इकोनॉमिक्स की सीमित दृश्यता",
      "श्रेणी पर नियामक और कानूनी दबाव",
    ],
    firmContextPrefix: "फर्म संदर्भ",
    noFirmNotes: "इस कंपनी पर फर्म की पिछली कोई टिप्पणी नहीं है।",
    fallbacks: {
      funding: "हालिया फंडिंग",
      product: "मज़बूत उत्पाद गति",
      team: "कोर टीम में प्रतिभा घनत्व",
      recentNews: "निरंतर उत्पाद शिपिंग",
    },
  },
  de: {
    tlDr: (co, f) =>
      `${co} zeigt starke Dynamik mit ${f}; tiefere Due Diligence lohnt sich angesichts der wettbewerbsintensiven KI-Landschaft.`,
    summary: (co, p, n) =>
      `${co} ist derzeit als führender Akteur in seiner Kategorie positioniert. ${p} Aktuelle Signale umfassen ${n}.`,
    risks: [
      "Intensiver Wettbewerbsdruck in der Kategorie",
      "Begrenzte Sichtbarkeit von Margen und Unit Economics",
      "Regulatorische und rechtliche Risiken der Kategorie",
    ],
    firmContextPrefix: "Firmenkontext",
    noFirmNotes: "Keine früheren Firmennotizen zu diesem Unternehmen.",
    fallbacks: {
      funding: "kürzliche Finanzierung",
      product: "Starke Produktdynamik",
      team: "Hohe Talentdichte",
      recentNews: "kontinuierliche Produktauslieferung",
    },
  },
};

function mockMemo(input: LLMInput): { text: string; modelId: string } {
  const b = input.bundle;
  const langCode = input.targetLanguage?.code ?? "en";
  const t = MOCK_TEMPLATES[langCode] ?? MOCK_TEMPLATES.en;

  const funding = b.signals.funding ?? t.fallbacks.funding;
  const product = b.signals.product ?? t.fallbacks.product;
  const team = b.signals.team ?? t.fallbacks.team;
  const recentNews = b.signals.recentNews?.[0] ?? t.fallbacks.recentNews;

  const memo: LLMMemoOutput = {
    tlDr: t.tlDr(input.companyName, funding),
    summary: t.summary(input.companyName, product, recentNews),
    positives: [funding, product, team].slice(0, 3),
    risks: t.risks,
    competitors: b.signals.competitors ?? ["TBD"],
    firmContext: input.firmNotes.length
      ? `${t.firmContextPrefix}: ${input.firmNotes[0].author} — "${input.firmNotes[0].note}"`
      : t.noFirmNotes,
    recommendation: "Deeper diligence",
    sources: b.searchResults.slice(0, 5).map((s) => ({
      title: s.title,
      url: s.url,
    })),
  };
  return {
    text: JSON.stringify(memo),
    modelId: `mock-v1-${langCode}`,
  };
}

export async function generateMemo(
  input: LLMInput,
  provider: LLMProvider,
): Promise<{ memo: LLMMemoOutput; modelUsed: string; provider: LLMProvider }> {
  const prompt = buildUserPrompt(input);

  let text = "";
  let modelUsed = "";
  let used: LLMProvider = provider;

  try {
    if (provider === "bedrock") {
      if (
        !process.env.AWS_ACCESS_KEY_ID &&
        !process.env.AWS_BEARER_TOKEN_BEDROCK
      ) {
        throw new Error("no-bedrock-credentials");
      }
      const r = await invokeBedrock(prompt, input.targetLanguage);
      text = r.text;
      modelUsed = r.modelId;
    } else if (provider === "openai") {
      if (!process.env.OPENAI_API_KEY) throw new Error("no-openai-key");
      const r = await invokeOpenAI(prompt, input.targetLanguage);
      text = r.text;
      modelUsed = r.modelId;
    } else {
      const r = mockMemo(input);
      text = r.text;
      modelUsed = r.modelId;
      used = "mock";
    }
  } catch {
    const r = mockMemo(input);
    text = r.text;
    modelUsed = r.modelId;
    used = "mock";
  }

  let memo: LLMMemoOutput;
  try {
    memo = parseMemo(text);
  } catch {
    const r = mockMemo(input);
    memo = parseMemo(r.text);
    modelUsed = r.modelId;
    used = "mock";
  }

  return { memo, modelUsed, provider: used };
}
