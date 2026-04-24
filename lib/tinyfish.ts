import { ResearchBundle } from "./types";

const MOCK_BUNDLES: Record<string, ResearchBundle> = {
  anthropic: {
    company: "Anthropic",
    searchResults: [
      {
        title: "Anthropic raises $3.5B at $61.5B valuation — Reuters",
        url: "https://www.reuters.com/technology/anthropic-raises-funding-2026",
        snippet:
          "Claude maker Anthropic has closed a $3.5B round led by Lightspeed, valuing the firm at $61.5 billion.",
      },
      {
        title: "Claude 4.5 Sonnet tops coding benchmarks — The Information",
        url: "https://www.theinformation.com/anthropic-claude-45",
        snippet:
          "Anthropic's latest model sets new state-of-the-art on SWE-bench, surpassing GPT-5 on coding tasks.",
      },
      {
        title: "Anthropic inks $10B Amazon strategic partnership — CNBC",
        url: "https://www.cnbc.com/anthropic-amazon-deal",
        snippet:
          "Amazon commits additional $4B, making Anthropic workloads exclusive on AWS Trainium.",
      },
    ],
    fetchedPages: [
      {
        url: "https://anthropic.com/company",
        title: "Anthropic — About",
        content:
          "Anthropic is an AI safety company. ~900 employees, headquartered in San Francisco. Founders: Dario and Daniela Amodei. Products: Claude API, Claude for Enterprise, Computer Use.",
      },
      {
        url: "https://www.linkedin.com/company/anthropicresearch",
        title: "Anthropic LinkedIn",
        content:
          "Employee count: 912 (+44% YoY). Recent hires include VP Sales from Snowflake, VP Engineering from Stripe.",
      },
    ],
    signals: {
      funding: "$3.5B Series F at $61.5B post (led by Lightspeed, Mar 2026)",
      team: "912 employees, +44% YoY. Strong recent enterprise-sales hires.",
      product: "Claude 4.5 Sonnet leads on coding; Computer Use gaining traction.",
      recentNews: [
        "Amazon extended partnership to $10B total",
        "Claude 4.5 SOTA on SWE-bench",
        "Rumored acquisition interest in Notion (unconfirmed)",
      ],
      competitors: ["OpenAI", "Google DeepMind", "xAI", "Mistral"],
    },
  },
  openai: {
    company: "OpenAI",
    searchResults: [
      {
        title: "OpenAI valuation hits $500B on secondary — FT",
        url: "https://ft.com/openai-500b",
        snippet:
          "OpenAI's latest tender offer values the firm at $500B, up from $157B one year ago.",
      },
      {
        title: "OpenAI launches Sora 2 video model — The Verge",
        url: "https://theverge.com/openai-sora-2",
        snippet:
          "Sora 2 generates 5-minute coherent video clips, rivaling Runway and Pika.",
      },
    ],
    fetchedPages: [
      {
        url: "https://openai.com/careers",
        title: "OpenAI Careers",
        content:
          "Currently hiring 340+ roles across Applied AI, Research, and GTM. Major push in enterprise sales.",
      },
    ],
    signals: {
      funding: "$500B secondary tender (Mar 2026)",
      team: "~4,200 employees (+70% YoY). Heavy enterprise-sales expansion.",
      product: "ChatGPT 650M weekly users; GPT-5 rollout; Sora 2 launched.",
      recentNews: [
        "Microsoft partnership restructured (50% revenue share)",
        "SEC probe over non-profit conversion closed",
        "Altman spinning out hardware division with Jony Ive",
      ],
      competitors: ["Anthropic", "Google DeepMind", "xAI", "Meta"],
    },
  },
  cursor: {
    company: "Cursor",
    searchResults: [
      {
        title: "Anysphere (Cursor) at $9B valuation — Bloomberg",
        url: "https://bloomberg.com/cursor-9b",
        snippet:
          "AI code editor Cursor closes $900M at $9B valuation led by Thrive Capital.",
      },
      {
        title: "Cursor hits $300M ARR in 18 months — TechCrunch",
        url: "https://techcrunch.com/cursor-arr",
        snippet:
          "Cursor reaches $300M annualized revenue, one of the fastest-growing SaaS companies ever.",
      },
    ],
    fetchedPages: [
      {
        url: "https://cursor.com/about",
        title: "Cursor — About",
        content:
          "AI-first code editor built on VS Code. ~100 employees. Founded 2022 by Anysphere (Michael Truell, Sualeh Asif, Arvid Lunnemark, Aman Sanger).",
      },
    ],
    signals: {
      funding: "$900M Series C at $9B post (Thrive Capital, Jan 2026)",
      team: "~100 employees — extreme per-capita revenue ratio.",
      product: "Dominant AI IDE; direct competition with GitHub Copilot, Windsurf.",
      recentNews: [
        "Crossed $300M ARR",
        "Released background agents feature",
        "Launched Cursor Cloud for enterprise",
      ],
      competitors: ["GitHub Copilot", "Windsurf (Codeium)", "Zed", "Replit"],
    },
  },
  perplexity: {
    company: "Perplexity",
    searchResults: [
      {
        title: "Perplexity faces NYT copyright suit — Reuters",
        url: "https://reuters.com/perplexity-nyt",
        snippet:
          "New York Times sues Perplexity over article scraping and verbatim reproduction.",
      },
      {
        title: "Perplexity launches ad-supported tier — TechCrunch",
        url: "https://techcrunch.com/perplexity-ads",
        snippet:
          "Perplexity rolls out sponsored answers, signaling shift from pure subscription.",
      },
    ],
    fetchedPages: [
      {
        url: "https://perplexity.ai/about",
        title: "Perplexity",
        content:
          "Answer engine founded 2022 by Aravind Srinivas. ~200 employees. Valuation ~$9B (2026).",
      },
    ],
    signals: {
      funding: "$500M at $9B post (Dec 2025)",
      team: "~200 employees",
      product: "Consumer answer engine; Pro tier $20/mo; Enterprise tier growing.",
      recentNews: [
        "NYT copyright lawsuit ongoing",
        "Ad tier launched — mixed reception",
        "Aravind tweeted about potential IPO in 2027",
      ],
      competitors: ["Google", "ChatGPT Search", "You.com"],
    },
  },
  scale: {
    company: "Scale AI",
    searchResults: [
      {
        title: "Scale AI lands $14B DoD contract — Defense News",
        url: "https://defensenews.com/scale-dod",
        snippet:
          "Pentagon awards Scale AI the largest AI infrastructure contract in US history.",
      },
    ],
    fetchedPages: [
      {
        url: "https://scale.com/careers",
        title: "Scale AI Careers",
        content: "Heavy defense & federal hiring; ~900 employees.",
      },
    ],
    signals: {
      funding: "$1B Series F at $13.8B post (May 2024)",
      team: "~900 employees, +20% YoY",
      product: "Data labeling, Defense GenAI Scale Donovan platform.",
      recentNews: [
        "$14B DoD 'Thunderforge' contract",
        "Meta acquired 49% stake — regulatory review pending",
        "Wang stepped down as CEO to lead Meta Superintelligence Lab",
      ],
      competitors: ["Labelbox", "Surge AI", "Turing"],
    },
  },
  databricks: {
    company: "Databricks",
    searchResults: [
      {
        title: "Databricks files confidentially for IPO — WSJ",
        url: "https://wsj.com/databricks-ipo",
        snippet:
          "Data + AI platform Databricks files confidential S-1 for 2026 listing.",
      },
    ],
    fetchedPages: [
      {
        url: "https://databricks.com/company",
        title: "Databricks",
        content:
          "Lakehouse platform; ~8,000 employees; founded 2013 at UC Berkeley.",
      },
    ],
    signals: {
      funding: "$10B at $62B post (Dec 2024)",
      team: "~8,000 employees",
      product: "Lakehouse, Mosaic AI, MLflow. Dominant enterprise data + AI platform.",
      recentNews: [
        "Confidential S-1 filed",
        "Acquired MosaicML for $1.3B (closed)",
        "$2.4B ARR, growing 60% YoY",
      ],
      competitors: ["Snowflake", "AWS (SageMaker)", "Google (Vertex AI)"],
    },
  },
  stripe: {
    company: "Stripe",
    searchResults: [
      {
        title: "Stripe hits $91.5B valuation on tender — Bloomberg",
        url: "https://bloomberg.com/stripe-91b",
        snippet: "Stripe's secondary tender values the firm at $91.5B.",
      },
    ],
    fetchedPages: [
      {
        url: "https://stripe.com/about",
        title: "Stripe",
        content: "Payments infrastructure; ~8,500 employees; founded 2010.",
      },
    ],
    signals: {
      funding: "$91.5B secondary tender (Feb 2026)",
      team: "~8,500 employees",
      product: "Payments, Radar, Treasury, Issuing, Atlas; Stripe AI acquisitions.",
      recentNews: [
        "Acquired Bridge (stablecoin) for $1.1B",
        "Launched embedded finance for SaaS",
        "IPO timing still uncertain — 2027 earliest",
      ],
      competitors: ["Adyen", "PayPal/Braintree", "Square/Block"],
    },
  },
  notion: {
    company: "Notion",
    searchResults: [
      {
        title: "Notion AI agents enter GA — The Verge",
        url: "https://theverge.com/notion-agents",
        snippet: "Notion ships autonomous agents for workspace automation.",
      },
    ],
    fetchedPages: [
      {
        url: "https://notion.so/about",
        title: "Notion",
        content: "Productivity suite; ~800 employees; $10B last round.",
      },
    ],
    signals: {
      funding: "$275M at $10B post (Oct 2021; no new round)",
      team: "~800 employees",
      product: "Notion AI agents, Notion Calendar, Notion Mail.",
      recentNews: [
        "Launched Notion agents GA",
        "Growth decelerated — competing with Coda, Craft, and AI-native tools",
        "Rumored secondary at flat valuation",
      ],
      competitors: ["Coda", "ClickUp", "Airtable", "Craft"],
    },
  },
};

export type TinyFishClient = {
  search: (query: string) => Promise<{
    title: string;
    url: string;
    snippet: string;
  }[]>;
  fetch: (url: string) => Promise<{ title: string; content: string }>;
  researchCompany: (companyKey: string) => Promise<ResearchBundle>;
  backend: "real" | "mock";
};

function hasKey(): boolean {
  return !!process.env.TINYFISH_API_KEY;
}

async function realSearch(query: string) {
  const res = await fetch(
    `${process.env.TINYFISH_BASE_URL ?? "https://agent.tinyfish.ai"}/v1/search`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.TINYFISH_API_KEY}`,
      },
      body: JSON.stringify({ query, num_results: 5 }),
    },
  );
  if (!res.ok) throw new Error(`TinyFish search ${res.status}`);
  const data = (await res.json()) as {
    results?: { title: string; url: string; snippet: string }[];
  };
  return data.results ?? [];
}

async function realFetch(url: string) {
  const res = await fetch(
    `${process.env.TINYFISH_BASE_URL ?? "https://agent.tinyfish.ai"}/v1/fetch`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.TINYFISH_API_KEY}`,
      },
      body: JSON.stringify({ url, format: "markdown" }),
    },
  );
  if (!res.ok) throw new Error(`TinyFish fetch ${res.status}`);
  const data = (await res.json()) as { title?: string; content?: string };
  return { title: data.title ?? url, content: data.content ?? "" };
}

export function getTinyFish(): TinyFishClient {
  const useMock = !hasKey();

  return {
    backend: useMock ? "mock" : "real",

    async search(query: string) {
      if (useMock) {
        const key = query.toLowerCase();
        const match = Object.values(MOCK_BUNDLES).find((b) =>
          key.includes(b.company.toLowerCase()),
        );
        return match?.searchResults ?? [];
      }
      try {
        return await realSearch(query);
      } catch {
        return [];
      }
    },

    async fetch(url: string) {
      if (useMock) {
        const match = Object.values(MOCK_BUNDLES).find((b) =>
          b.fetchedPages.some((p) => url.includes(p.url.replace(/^https?:\/\//, ""))),
        );
        const page = match?.fetchedPages[0];
        return { title: page?.title ?? url, content: page?.content ?? "" };
      }
      try {
        return await realFetch(url);
      } catch {
        return { title: url, content: "" };
      }
    },

    async researchCompany(companyKey: string) {
      const key = companyKey.toLowerCase();
      if (useMock) {
        return MOCK_BUNDLES[key] ?? MOCK_BUNDLES.anthropic;
      }
      try {
        const search = await realSearch(`${companyKey} funding news 2026`);
        const top = search.slice(0, 3);
        const fetched = await Promise.all(
          top.map((s) => realFetch(s.url).catch(() => ({ title: s.title, content: s.snippet }))),
        );
        return {
          company: companyKey,
          searchResults: search,
          fetchedPages: top.map((s, i) => ({
            url: s.url,
            title: fetched[i].title,
            content: fetched[i].content.slice(0, 2000),
          })),
          signals: {},
        };
      } catch {
        return MOCK_BUNDLES[key] ?? MOCK_BUNDLES.anthropic;
      }
    },
  };
}
