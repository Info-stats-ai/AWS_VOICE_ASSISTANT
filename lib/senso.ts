/**
 * Senso integration.
 *
 *  1. Senso GEO  — pulls "AI consensus" across ChatGPT / Claude / Perplexity / Gemini
 *                  for a company. A unique diligence signal no competitor has.
 *  2. cited.md   — after a memo is generated, publish a summary stub back to the
 *                  agentic web so other agents can cite DealDive.
 *
 * Both paths fall back to realistic mock data when no SENSO_API_KEY is set, so
 * the demo keeps working offline.
 */

export type AiConsensus = {
  overallSentiment: "positive" | "mixed" | "negative";
  perEngine: {
    engine: "ChatGPT" | "Claude" | "Perplexity" | "Gemini";
    summary: string;
  }[];
  topNarratives: string[];
  citationCount7d: number;
  blindSpots: string[];
};

export type CitedPublishResult = {
  url: string;
  handle: string;
  slug: string;
  published: boolean;
  backend: "real" | "mock";
};

const SENSO_BASE =
  process.env.SENSO_BASE_URL ?? "https://api.senso.ai";

function hasKey(): boolean {
  return !!process.env.SENSO_API_KEY;
}

function handleFromEnv(): string {
  return (process.env.SENSO_HANDLE ?? "dealdive").replace(/[^a-z0-9-]/gi, "-");
}

function mockConsensus(company: string): AiConsensus {
  const key = company.toLowerCase();

  const KNOWN: Record<string, AiConsensus> = {
    anthropic: {
      overallSentiment: "positive",
      perEngine: [
        {
          engine: "ChatGPT",
          summary:
            "Anthropic is a leading AI safety lab; emphasis on Claude's enterprise adoption and constitutional-AI approach.",
        },
        {
          engine: "Claude",
          summary:
            "Founded by former OpenAI researchers; focuses on helpful, harmless, and honest AI with Claude models.",
        },
        {
          engine: "Perplexity",
          summary:
            "Heavy focus on the $10B Amazon partnership and Claude 4.5 Sonnet's SWE-bench dominance.",
        },
        {
          engine: "Gemini",
          summary:
            "Acknowledged competitor in the foundation-model space; strong research credentials, enterprise SLAs maturing.",
        },
      ],
      topNarratives: [
        "Strong enterprise sales momentum",
        "Amazon strategic partnership is defining distribution",
        "Code-generation leadership via Claude 4.5",
      ],
      citationCount7d: 3412,
      blindSpots: [
        "Consumer brand still weaker than OpenAI",
        "API-only revenue model rarely questioned",
      ],
    },
    openai: {
      overallSentiment: "mixed",
      perEngine: [
        {
          engine: "ChatGPT",
          summary:
            "OpenAI is the market-defining consumer AI company; emphasis on GPT-5 capabilities and Sora 2.",
        },
        {
          engine: "Claude",
          summary:
            "Competitor. Scale and consumer reach are notable; governance structure is frequently discussed.",
        },
        {
          engine: "Perplexity",
          summary:
            "Focus on Microsoft restructuring and the $500B secondary valuation.",
        },
        {
          engine: "Gemini",
          summary:
            "Primary rival in LLM market; positioned as consumer-heavy versus Google's enterprise-integrated approach.",
        },
      ],
      topNarratives: [
        "Governance concerns around for-profit conversion",
        "Sora 2 reopens video-AI narrative",
        "Enterprise push via custom-GPT + ChatGPT Enterprise",
      ],
      citationCount7d: 9824,
      blindSpots: [
        "Actual unit economics rarely surfaced",
        "Hardware spin-out implications under-discussed",
      ],
    },
    cursor: {
      overallSentiment: "positive",
      perEngine: [
        {
          engine: "ChatGPT",
          summary:
            "Cursor is the most-recommended AI-native code editor; strong developer love.",
        },
        {
          engine: "Claude",
          summary:
            "Cursor uses Claude as a major backend; engineering-tool category leader.",
        },
        {
          engine: "Perplexity",
          summary:
            "Coverage dominated by $300M ARR reports and Series C at $9B.",
        },
        {
          engine: "Gemini",
          summary:
            "Cited as a leading AI-first IDE; competitive with Windsurf, Zed.",
        },
      ],
      topNarratives: [
        "Fastest-growing dev tool ever",
        "Category-defining product",
        "Enterprise expansion via Cursor Cloud",
      ],
      citationCount7d: 2106,
      blindSpots: [
        "Moat vs. VSCode + open-source alternatives under-analyzed",
      ],
    },
  };

  if (KNOWN[key]) return KNOWN[key];

  // Generic template for any other company
  return {
    overallSentiment: "mixed",
    perEngine: [
      {
        engine: "ChatGPT",
        summary: `${company} is described as an active player in its category with steady coverage.`,
      },
      {
        engine: "Claude",
        summary: `${company} appears in context of its category leaders and competitive dynamics.`,
      },
      {
        engine: "Perplexity",
        summary: `${company}'s recent news dominates its live web presence.`,
      },
      {
        engine: "Gemini",
        summary: `${company} is mentioned alongside peer category companies.`,
      },
    ],
    topNarratives: [
      "Category momentum",
      "Competitive positioning",
      "Recent product shipping",
    ],
    citationCount7d: Math.floor(100 + Math.random() * 900),
    blindSpots: ["Financial signals weakly covered"],
  };
}

async function realConsensus(company: string): Promise<AiConsensus | null> {
  try {
    const res = await fetch(`${SENSO_BASE}/v1/geo/query`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.SENSO_API_KEY}`,
      },
      body: JSON.stringify({
        query: company,
        engines: ["chatgpt", "claude", "perplexity", "gemini"],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<AiConsensus>;
    return {
      overallSentiment: (data.overallSentiment ?? "mixed") as
        | "positive"
        | "mixed"
        | "negative",
      perEngine: Array.isArray(data.perEngine) ? data.perEngine : [],
      topNarratives: Array.isArray(data.topNarratives)
        ? data.topNarratives
        : [],
      citationCount7d:
        typeof data.citationCount7d === "number" ? data.citationCount7d : 0,
      blindSpots: Array.isArray(data.blindSpots) ? data.blindSpots : [],
    };
  } catch {
    return null;
  }
}

export async function fetchAiConsensus(
  company: string,
): Promise<{ consensus: AiConsensus; backend: "real" | "mock" }> {
  if (hasKey()) {
    const real = await realConsensus(company);
    if (real) return { consensus: real, backend: "real" };
  }
  return { consensus: mockConsensus(company), backend: "mock" };
}

export async function publishToCitedMd(params: {
  company: string;
  tlDr: string;
  summary: string;
  positives: string[];
  risks: string[];
  sources: { title: string; url: string }[];
}): Promise<CitedPublishResult> {
  const handle = handleFromEnv();
  const slug = `${params.company
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}-diligence-${Date.now().toString(36)}`;

  const url = `https://cited.md/${handle}/${slug}`;

  const body = {
    title: `${params.company} — DealDive diligence memo`,
    handle,
    slug,
    tags: ["diligence", "vc", "ai-agent", params.company.toLowerCase()],
    body: buildCitedBody(params),
    provenance: {
      author: "DealDive Agent",
      generatedAt: new Date().toISOString(),
      tool: "dealdive",
    },
  };

  if (!hasKey()) {
    return { url, handle, slug, published: false, backend: "mock" };
  }

  try {
    const res = await fetch(`${SENSO_BASE}/v1/cited/publish`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.SENSO_API_KEY}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      return { url, handle, slug, published: false, backend: "mock" };
    }
    const data = (await res.json()) as { url?: string };
    return {
      url: data.url ?? url,
      handle,
      slug,
      published: true,
      backend: "real",
    };
  } catch {
    return { url, handle, slug, published: false, backend: "mock" };
  }
}

function buildCitedBody(params: {
  company: string;
  tlDr: string;
  summary: string;
  positives: string[];
  risks: string[];
  sources: { title: string; url: string }[];
}): string {
  return [
    `# ${params.company} — first-pass diligence`,
    "",
    `**TL;DR.** ${params.tlDr}`,
    "",
    `## Summary`,
    params.summary,
    "",
    `## Positive signals`,
    ...params.positives.map((p) => `- ${p}`),
    "",
    `## Risks`,
    ...params.risks.map((r) => `- ${r}`),
    "",
    `## Sources`,
    ...params.sources.map((s, i) => `${i + 1}. [${s.title}](${s.url})`),
    "",
    `---`,
    `_Published by DealDive — the governed AI diligence agent._`,
  ].join("\n");
}

export function sensoBackend(): "real" | "mock" {
  return hasKey() ? "real" : "mock";
}
