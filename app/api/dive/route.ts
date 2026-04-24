import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import {
  getCompany,
  getCompanyByName,
  getFirmNotes,
  getUser,
  saveMemo,
} from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { cacheBackend, cacheGet, cacheSet } from "@/lib/cache";
import { getTinyFish } from "@/lib/tinyfish";
import { generateMemo } from "@/lib/llm";
import { allowedTools, isAllowed } from "@/lib/policy";
import {
  DealMemo,
  LLMProvider,
  PROMPT_VERSION,
  isDiligenceEnabled,
  languageByCode,
} from "@/lib/types";
import { fetchAiConsensus, publishToCitedMd, sensoBackend } from "@/lib/senso";

export const runtime = "nodejs";

const CACHE_TTL_SECONDS = 24 * 60 * 60;

function pickProvider(req: NextRequest): LLMProvider {
  const q = req.nextUrl.searchParams.get("provider");
  const p = (q ?? process.env.LLM_PROVIDER ?? "mock").toLowerCase();
  if (p === "bedrock" || p === "openai" || p === "mock") return p;
  return "mock";
}

export async function POST(req: NextRequest) {
  if (!isDiligenceEnabled()) {
    return NextResponse.json(
      { ok: false, error: "diligence features are disabled" },
      { status: 404 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    company?: string;
    userId?: string;
    provider?: LLMProvider;
    language?: string;
  };

  const companyName = (body.company ?? "").trim();
  const userId = body.userId ?? "u_omkar";
  const providerRequested: LLMProvider =
    body.provider ?? pickProvider(req) ?? "mock";
  const language = languageByCode(body.language ?? "en");

  if (!companyName) {
    return NextResponse.json(
      { ok: false, error: "company is required" },
      { status: 400 },
    );
  }

  const user = getUser(userId);
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "unknown user" },
      { status: 401 },
    );
  }

  appendAudit({
    eventType: "auth.verify",
    actor: user.id,
    detail: { name: user.name, role: user.role, email: user.email },
  });

  appendAudit({
    eventType: "policy.check",
    actor: user.id,
    detail: { role: user.role, allowed: allowedTools(user.role) },
  });

  for (const tool of ["tinyfish.search", "tinyfish.fetch", "llm.invoke"]) {
    if (!isAllowed(user.role, tool)) {
      return NextResponse.json(
        {
          ok: false,
          error: `role '${user.role}' not allowed to use '${tool}'`,
        },
        { status: 403 },
      );
    }
  }

  const company =
    getCompany(companyName.toLowerCase().replace(/\s+/g, "")) ??
    getCompanyByName(companyName);
  const resolvedCompanyId =
    company?.id ?? companyName.toLowerCase().replace(/[^a-z0-9]/g, "");
  const resolvedCompanyName = company?.name ?? companyName;

  const cacheKey = `dive:v1:${resolvedCompanyId}:${providerRequested}:${language.code}`;
  appendAudit({
    eventType: "redis.lookup",
    actor: user.id,
    detail: { key: cacheKey, backend: cacheBackend() },
  });

  const cached = await cacheGet(cacheKey);
  if (cached) {
    const memo = JSON.parse(cached) as DealMemo;
    appendAudit({
      eventType: "redis.lookup",
      actor: user.id,
      detail: { key: cacheKey, hit: true, memoId: memo.id },
    });
    return NextResponse.json({ ok: true, memo, cached: true });
  }

  const tf = getTinyFish();
  appendAudit({
    eventType: "tinyfish.search",
    actor: user.id,
    detail: {
      query: `${resolvedCompanyName} funding news 2026`,
      backend: tf.backend,
    },
  });

  const [bundle, consensusResult] = await Promise.all([
    tf.researchCompany(resolvedCompanyId),
    fetchAiConsensus(resolvedCompanyName),
  ]);

  appendAudit({
    eventType: "senso.geo.query",
    actor: user.id,
    detail: {
      company: resolvedCompanyName,
      backend: consensusResult.backend,
      engines: consensusResult.consensus.perEngine.map((p) => p.engine),
      citationCount7d: consensusResult.consensus.citationCount7d,
    },
  });

  for (const page of bundle.fetchedPages.slice(0, 3)) {
    appendAudit({
      eventType: "tinyfish.fetch",
      actor: user.id,
      detail: { url: page.url, title: page.title, backend: tf.backend },
    });
  }

  const notes = company ? getFirmNotes(company.id) : [];

  appendAudit({
    eventType: "llm.invoke",
    actor: user.id,
    detail: {
      provider: providerRequested,
      promptVersion: PROMPT_VERSION,
      firmNotesCount: notes.length,
      language: language.code,
      languageLabel: language.label,
    },
  });

  const { memo: memoData, modelUsed, provider: providerUsed } =
    await generateMemo(
      {
        companyName: resolvedCompanyName,
        firmNotes: notes.map((n) => ({
          author: n.author,
          note: n.noteText,
          date: n.createdAt.slice(0, 10),
        })),
        bundle,
        targetLanguage: { code: language.code, label: language.label },
      },
      providerRequested,
    );

  const citedMd = await publishToCitedMd({
    company: resolvedCompanyName,
    tlDr: memoData.tlDr,
    summary: memoData.summary,
    positives: memoData.positives,
    risks: memoData.risks,
    sources: memoData.sources,
  });

  appendAudit({
    eventType: "senso.cited.publish",
    actor: user.id,
    detail: {
      url: citedMd.url,
      handle: citedMd.handle,
      slug: citedMd.slug,
      backend: citedMd.backend,
      published: citedMd.published,
    },
  });

  const memo: DealMemo = {
    id: `memo_${nanoid(10)}`,
    companyId: resolvedCompanyId,
    userId: user.id,
    ...memoData,
    aiConsensus: {
      ...consensusResult.consensus,
      backend: consensusResult.backend,
    },
    citedMd,
    modelUsed,
    provider: providerUsed,
    promptVersion: PROMPT_VERSION,
    createdAt: new Date().toISOString(),
  };

  if (company) {
    saveMemo(memo);
    appendAudit({
      eventType: "db.write",
      actor: user.id,
      detail: { table: "deal_memos", id: memo.id, companyId: memo.companyId },
    });
  }

  await cacheSet(cacheKey, JSON.stringify(memo), CACHE_TTL_SECONDS);
  appendAudit({
    eventType: "redis.write",
    actor: user.id,
    detail: { key: cacheKey, ttl: CACHE_TTL_SECONDS, backend: cacheBackend() },
  });

  return NextResponse.json({
    ok: true,
    memo,
    cached: false,
    sensoBackend: sensoBackend(),
  });
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    hint: "POST { company, userId?, provider? }",
  });
}
