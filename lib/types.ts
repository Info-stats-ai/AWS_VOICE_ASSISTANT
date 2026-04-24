export type Role = "analyst" | "partner" | "compliance";

export type LLMProvider = "bedrock" | "openai" | "mock";

export type Company = {
  id: string;
  name: string;
  domain: string;
  description: string;
  trackedSince: string;
  lastCheckedAt?: string;
  lastRiskScore?: number;
};

export type FirmNote = {
  id: string;
  companyId: string;
  author: string;
  noteText: string;
  createdAt: string;
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export type DealMemo = {
  id: string;
  companyId: string;
  userId: string;
  tlDr: string;
  summary: string;
  positives: string[];
  risks: string[];
  competitors: string[];
  firmContext: string;
  recommendation: "Pursue" | "Deeper diligence" | "Pass" | "Watch";
  sources: { title: string; url: string }[];
  aiConsensus?: {
    overallSentiment: "positive" | "mixed" | "negative";
    perEngine: { engine: string; summary: string }[];
    topNarratives: string[];
    citationCount7d: number;
    blindSpots: string[];
    backend: "real" | "mock";
  };
  citedMd?: {
    url: string;
    handle: string;
    slug: string;
    published: boolean;
    backend: "real" | "mock";
  };
  modelUsed: string;
  provider: LLMProvider;
  promptVersion: string;
  createdAt: string;
};

export type AuditEvent = {
  id: number;
  ts: string;
  eventType:
    | "auth.verify"
    | "policy.check"
    | "redis.lookup"
    | "redis.write"
    | "tinyfish.search"
    | "tinyfish.fetch"
    | "llm.invoke"
    | "db.write"
    | "audit.append"
    | "senso.geo.query"
    | "senso.cited.publish";
  actor: string;
  detail: Record<string, unknown>;
  prevHash: string;
  thisHash: string;
};

export type ResearchBundle = {
  company: string;
  searchResults: { title: string; url: string; snippet: string }[];
  fetchedPages: { url: string; title: string; content: string }[];
  signals: {
    funding?: string;
    team?: string;
    product?: string;
    recentNews?: string[];
    competitors?: string[];
  };
};

export const ROLE_TOOLS: Record<Role, string[]> = {
  analyst: ["tinyfish.search", "tinyfish.fetch", "llm.invoke"],
  partner: ["tinyfish.search", "tinyfish.fetch", "llm.invoke", "memo.export"],
  compliance: [
    "tinyfish.search",
    "tinyfish.fetch",
    "llm.invoke",
    "memo.export",
    "audit.export_sec",
  ],
};

export const PROMPT_VERSION = "dealdive-v1.0.0";

export type Language = {
  code: string;
  label: string;
  bcp47: string;
};

export const SUPPORTED_LANGUAGES: Language[] = [
  { code: "en", label: "English", bcp47: "en-US" },
  { code: "es", label: "Español", bcp47: "es-ES" },
  { code: "fr", label: "Français", bcp47: "fr-FR" },
  { code: "de", label: "Deutsch", bcp47: "de-DE" },
  { code: "pt", label: "Português", bcp47: "pt-BR" },
  { code: "hi", label: "हिन्दी", bcp47: "hi-IN" },
  { code: "zh", label: "中文", bcp47: "zh-CN" },
  { code: "ja", label: "日本語", bcp47: "ja-JP" },
  { code: "ko", label: "한국어", bcp47: "ko-KR" },
  { code: "ar", label: "العربية", bcp47: "ar-SA" },
];

export function languageByCode(code: string): Language {
  return (
    SUPPORTED_LANGUAGES.find((l) => l.code === code) ?? SUPPORTED_LANGUAGES[0]
  );
}

