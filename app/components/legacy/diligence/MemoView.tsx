"use client";

import { DealMemo } from "@/lib/types";

type Props = {
  memo: DealMemo | null;
  companyName: string | null;
  busy: boolean;
  onRunDive: () => void;
  voiceTranscript: string | null;
  voiceSpeaking: boolean;
};

const recColor: Record<DealMemo["recommendation"], string> = {
  Pursue: "text-emerald-300 bg-emerald-500/10 border-emerald-500/40",
  "Deeper diligence": "text-indigo-300 bg-indigo-500/10 border-indigo-500/40",
  Watch: "text-amber-300 bg-amber-500/10 border-amber-500/40",
  Pass: "text-rose-300 bg-rose-500/10 border-rose-500/40",
};

export default function MemoView({
  memo,
  companyName,
  busy,
  onRunDive,
  voiceTranscript,
  voiceSpeaking,
}: Props) {
  if (!companyName && !memo) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center py-20 gap-4">
        <div className="size-16 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 grid place-items-center border border-indigo-500/30">
          <svg
            className="size-7 text-indigo-300"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
            />
          </svg>
        </div>
        <div>
          <div className="text-lg font-medium">Pick a company, or speak</div>
          <div className="text-sm text-neutral-500 mt-1 max-w-md">
            Say <span className="text-neutral-300">"Do diligence on Anthropic"</span>{" "}
            — DealDive will run live-web research, firm memory, and a hash-chained
            audit log in under 10 seconds.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 py-2">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-neutral-500">
            Diligence memo
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {companyName}
          </h1>
          {memo?.createdAt && (
            <div className="text-xs text-neutral-500 mt-1">
              Generated {new Date(memo.createdAt).toLocaleString()} · model{" "}
              <span className="text-neutral-300">{memo.modelUsed}</span> · prompt{" "}
              <span className="text-neutral-300">{memo.promptVersion}</span>
            </div>
          )}
        </div>
        <button
          onClick={onRunDive}
          disabled={busy}
          className="shrink-0 text-sm font-medium px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-white shadow-lg shadow-indigo-500/25"
        >
          {busy ? "Running…" : "Run fresh dive"}
        </button>
      </div>

      {voiceTranscript && (
        <div className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/5 px-4 py-3 text-sm flex items-start gap-3">
          <span className="size-2 rounded-full bg-fuchsia-400 mt-1.5 live-dot" />
          <div className="flex-1">
            <div className="text-[11px] uppercase tracking-wider text-fuchsia-300 mb-1">
              {voiceSpeaking ? "Speaking…" : "Voice transcript"}
            </div>
            <div className="text-neutral-100">{voiceTranscript}</div>
          </div>
        </div>
      )}

      {!memo && busy && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-8 flex items-center gap-4">
          <div className="size-8 rounded-full border-2 border-neutral-700 border-t-indigo-400 animate-spin" />
          <div>
            <div className="text-sm font-medium">Running diligence...</div>
            <div className="text-xs text-neutral-500 mt-1">
              Live web research · firm memory · synthesis · audit log
            </div>
          </div>
        </div>
      )}

      {memo && (
        <>
          <div className="rounded-2xl bg-gradient-to-br from-indigo-500/10 to-fuchsia-500/5 border border-indigo-500/30 p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] uppercase tracking-wider text-indigo-300">
                TL;DR
              </span>
              <span
                className={`text-[11px] px-3 py-1 rounded-full border ${recColor[memo.recommendation]}`}
              >
                {memo.recommendation}
              </span>
            </div>
            <p className="text-[15px] leading-relaxed text-neutral-100">
              {memo.tlDr}
            </p>
          </div>

          <Section title="Summary">
            <p className="text-sm text-neutral-300 leading-relaxed">
              {memo.summary}
            </p>
          </Section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Section title="Positive signals" accent="emerald">
              <ul className="space-y-2">
                {memo.positives.map((p, i) => (
                  <li
                    key={i}
                    className="text-sm text-neutral-300 flex gap-2 items-start"
                  >
                    <span className="text-emerald-400 mt-0.5">+</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="Key risks" accent="rose">
              <ul className="space-y-2">
                {memo.risks.map((p, i) => (
                  <li
                    key={i}
                    className="text-sm text-neutral-300 flex gap-2 items-start"
                  >
                    <span className="text-rose-400 mt-0.5">−</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </Section>
          </div>

          <Section title="Firm context (private memory)" accent="amber">
            <p className="text-sm text-neutral-300 leading-relaxed italic">
              {memo.firmContext || "No prior firm notes on this company."}
            </p>
          </Section>

          <Section title="Competitors">
            <div className="flex flex-wrap gap-2">
              {memo.competitors.map((c, i) => (
                <span
                  key={i}
                  className="text-xs px-2.5 py-1 rounded-full bg-neutral-800 text-neutral-300 border border-neutral-700"
                >
                  {c}
                </span>
              ))}
            </div>
          </Section>

          {memo.aiConsensus && (
            <AiConsensusSection consensus={memo.aiConsensus} />
          )}

          {memo.citedMd && <CitedMdSection cited={memo.citedMd} />}

          <Section title="Sources (TinyFish live web)">
            <ul className="space-y-1.5">
              {memo.sources.map((s, i) => (
                <li key={i} className="text-sm">
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-300 hover:text-indigo-200 hover:underline"
                  >
                    [{i + 1}] {s.title}
                  </a>
                  <span className="text-neutral-600 text-xs ml-2">
                    {s.url.replace(/^https?:\/\//, "").slice(0, 60)}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
    </div>
  );
}

function AiConsensusSection({
  consensus,
}: {
  consensus: NonNullable<DealMemo["aiConsensus"]>;
}) {
  const sentimentTone: Record<
    "positive" | "mixed" | "negative",
    string
  > = {
    positive: "text-emerald-300 bg-emerald-500/10 border-emerald-500/40",
    mixed: "text-amber-300 bg-amber-500/10 border-amber-500/40",
    negative: "text-rose-300 bg-rose-500/10 border-rose-500/40",
  };
  return (
    <div className="rounded-xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/5 to-blue-500/5 p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-cyan-300">
            AI Consensus · via Senso GEO
          </div>
          <div className="text-[10px] text-neutral-500 mt-0.5">
            how the major LLMs describe this company today
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`text-[11px] px-2.5 py-1 rounded-full border ${sentimentTone[consensus.overallSentiment]}`}
          >
            {consensus.overallSentiment}
          </span>
          <span
            className={`text-[10px] px-2 py-1 rounded-full border ${
              consensus.backend === "real"
                ? "text-cyan-300 border-cyan-500/30 bg-cyan-500/5"
                : "text-amber-300 border-amber-500/30 bg-amber-500/5"
            }`}
          >
            {consensus.backend === "real" ? "live" : "demo"}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-3">
        {consensus.perEngine.map((e, i) => (
          <div
            key={i}
            className="rounded-lg bg-neutral-900/50 border border-neutral-800 p-3"
          >
            <div className="text-[11px] font-medium text-cyan-200 mb-1">
              {e.engine}
            </div>
            <div className="text-[12px] text-neutral-300 leading-relaxed">
              {e.summary}
            </div>
          </div>
        ))}
      </div>
      {consensus.topNarratives.length > 0 && (
        <div className="mt-2">
          <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1.5">
            Dominant narratives
          </div>
          <div className="flex flex-wrap gap-1.5">
            {consensus.topNarratives.map((n, i) => (
              <span
                key={i}
                className="text-[11px] px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-200 border border-cyan-500/30"
              >
                {n}
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="flex items-center gap-4 mt-3 text-[11px] text-neutral-500">
        <span>
          <span className="text-neutral-300">{consensus.citationCount7d.toLocaleString()}</span>{" "}
          citations in last 7d
        </span>
        {consensus.blindSpots.length > 0 && (
          <span>
            Blind spots:{" "}
            <span className="text-neutral-400">
              {consensus.blindSpots.join(" · ")}
            </span>
          </span>
        )}
      </div>
    </div>
  );
}

function CitedMdSection({
  cited,
}: {
  cited: NonNullable<DealMemo["citedMd"]>;
}) {
  return (
    <div className="rounded-xl border border-fuchsia-500/20 bg-fuchsia-500/5 p-4 flex items-center justify-between gap-4">
      <div>
        <div className="text-[11px] uppercase tracking-wider text-fuchsia-300">
          Published to the agentic web
        </div>
        <div className="text-[13px] text-neutral-100 mt-1 flex items-center gap-2">
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full border ${
              cited.backend === "real"
                ? "text-fuchsia-200 border-fuchsia-500/40 bg-fuchsia-500/10"
                : "text-amber-300 border-amber-500/30 bg-amber-500/5"
            }`}
          >
            {cited.backend === "real" ? "live on cited.md" : "cited.md preview"}
          </span>
          <span className="text-neutral-300 font-mono text-[11px] truncate">
            {cited.url}
          </span>
        </div>
        <div className="text-[11px] text-neutral-500 mt-1">
          Other agents (ChatGPT, Claude, Perplexity) can now discover and cite
          this memo via <span className="text-neutral-300">Senso</span> — DealDive feeds the agentic web.
        </div>
      </div>
      <a
        href={cited.url}
        target="_blank"
        rel="noreferrer"
        className="shrink-0 text-[11px] text-fuchsia-200 hover:text-white bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/30 rounded-lg px-3 py-1.5 transition-colors"
      >
        view ↗
      </a>
    </div>
  );
}

function Section({
  title,
  accent,
  children,
}: {
  title: string;
  accent?: "emerald" | "rose" | "amber";
  children: React.ReactNode;
}) {
  const border =
    accent === "emerald"
      ? "border-emerald-500/20"
      : accent === "rose"
        ? "border-rose-500/20"
        : accent === "amber"
          ? "border-amber-500/20"
          : "border-neutral-800";
  return (
    <div
      className={`rounded-xl border ${border} bg-neutral-900/40 p-4`}
    >
      <div className="text-[11px] uppercase tracking-wider text-neutral-500 mb-2">
        {title}
      </div>
      {children}
    </div>
  );
}
