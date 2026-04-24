"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Header from "./components/Header";
import CompanyGrid from "./components/CompanyGrid";
import MemoView from "./components/MemoView";
import AuditTrail from "./components/AuditTrail";
import VoiceButton from "./components/VoiceButton";
import VapiCall from "./components/VapiCall";
import {
  Company,
  DealMemo,
  LLMProvider,
  Role,
  languageByCode,
} from "@/lib/types";

type Config = {
  defaultProvider: LLMProvider;
  providersAvailable: { bedrock: boolean; openai: boolean };
  cacheBackend: "redis" | "memory";
  tinyfishBackend: "real" | "mock";
  sensoBackend: "real" | "mock";
  vapi: { publicKey: string | null; assistantId: string | null };
  guildWorkspace: string;
};

const USER_BY_ROLE: Record<Role, string> = {
  analyst: "u_omkar",
  partner: "u_marcus",
  compliance: "u_priya",
};

/** Heuristic: strip filler words and extract the company the user actually said. */
function extractCompany(transcript: string, known: Company[]): string {
  const t = transcript.toLowerCase();

  for (const c of known) {
    if (t.includes(c.name.toLowerCase())) return c.name;
    if (t.includes(c.id.toLowerCase())) return c.name;
  }

  // Fallback: grab the tail after trigger phrases
  const m =
    t.match(/(?:diligence on|research|about|brief me on|look up|prep on) (.+)/i) ??
    t.match(/(?:dive on|tell me about) (.+)/i);
  if (m) {
    return m[1]
      .replace(/[.?!,]$/, "")
      .trim()
      .split(" ")
      .slice(0, 3)
      .join(" ");
  }

  // Last resort: last noun-ish word
  return transcript.trim().split(" ").slice(-2).join(" ");
}

export default function DashboardPage() {
  const [config, setConfig] = useState<Config | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [memo, setMemo] = useState<DealMemo | null>(null);
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState<Role>("analyst");
  const [provider, setProvider] = useState<LLMProvider>("mock");
  const [language, setLanguage] = useState<string>("en");
  const [voiceTranscript, setVoiceTranscript] = useState<string | null>(null);
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);
  const [highlightIds, setHighlightIds] = useState<number[]>([]);

  const lang = languageByCode(language);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((c: Config) => {
        setConfig(c);
        if (c.providersAvailable.bedrock) setProvider("bedrock");
        else if (c.providersAvailable.openai) setProvider("openai");
        else setProvider((c.defaultProvider as LLMProvider) ?? "mock");
      })
      .catch(() => {});

    if (typeof navigator !== "undefined" && navigator.language) {
      const browserCode = navigator.language.slice(0, 2).toLowerCase();
      if (["en", "es", "fr", "de", "pt", "hi", "zh", "ja", "ko", "ar"].includes(browserCode)) {
        setLanguage(browserCode);
      }
    }

    fetch("/api/companies")
      .then((r) => r.json())
      .then((d) => setCompanies(d.companies ?? []))
      .catch(() => {});
  }, []);

  const refreshCompanies = useCallback(async () => {
    try {
      const r = await fetch("/api/companies", { cache: "no-store" });
      const d = await r.json();
      setCompanies(d.companies ?? []);
    } catch {
      // ignore
    }
  }, []);

  const selectCompany = useCallback(async (id: string) => {
    setSelectedId(id);
    const comp = companies.find((c) => c.id === id);
    setSelectedName(comp?.name ?? null);
    setMemo(null);
    try {
      const r = await fetch(`/api/memos/${id}`, { cache: "no-store" });
      const d = await r.json();
      if (d.latest) setMemo(d.latest);
    } catch {
      // ignore
    }
  }, [companies]);

  const runDive = useCallback(
    async (companyNameRaw: string, speakResult = false) => {
      const companyName = companyNameRaw.trim();
      if (!companyName) return;

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setBusy(true);
      setSelectedName(companyName);
      const matched = companies.find(
        (c) =>
          c.name.toLowerCase() === companyName.toLowerCase() ||
          c.id.toLowerCase() === companyName.toLowerCase(),
      );
      if (matched) {
        setSelectedId(matched.id);
        setMemo(null);
      }

      try {
        const res = await fetch("/api/dive", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            company: companyName,
            userId: USER_BY_ROLE[role],
            provider,
            language,
          }),
        });
        const data = await res.json();
        if (data.ok && data.memo) {
          setMemo(data.memo as DealMemo);
          await refreshCompanies();
          if (speakResult) speak(data.memo.tlDr);
        }
      } catch {
        // aborted or network
      } finally {
        setBusy(false);
      }
    },
    [companies, role, provider, language, refreshCompanies],
  );

  const speak = useCallback(
    (text: string) => {
      if (typeof window === "undefined") return;
      if (!("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang.bcp47;
      const voices = window.speechSynthesis.getVoices();
      const matched = voices.find((v) => v.lang?.startsWith(lang.code));
      if (matched) u.voice = matched;
      u.rate = 1.02;
      u.pitch = 1;
      u.onstart = () => setVoiceSpeaking(true);
      u.onend = () => setVoiceSpeaking(false);
      window.speechSynthesis.speak(u);
    },
    [lang],
  );

  const handleTranscript = useCallback(
    (text: string) => {
      setVoiceTranscript(text);
      const company = extractCompany(text, companies);
      if (company) runDive(company, true);
    },
    [companies, runDive],
  );

  if (!config) {
    return (
      <div className="min-h-screen grid place-items-center text-neutral-500">
        Loading DealDive…
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        role={role}
        onRoleChange={setRole}
        provider={provider}
        onProviderChange={setProvider}
        providerAvailable={config.providersAvailable}
        tinyfishBackend={config.tinyfishBackend}
        cacheBackend={config.cacheBackend}
        sensoBackend={config.sensoBackend ?? "mock"}
        guildUrl={config.guildWorkspace}
        language={language}
        onLanguageChange={setLanguage}
      />

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)_400px] gap-5">
        <aside className="min-w-0">
          <CompanyGrid
            companies={companies}
            selectedId={selectedId}
            onSelect={selectCompany}
            onRunDive={(n) => runDive(n, false)}
            busy={busy}
          />
        </aside>

        <section className="min-w-0 rounded-2xl border border-neutral-800 bg-neutral-900/30 px-5 py-4 relative">
          <MemoView
            memo={memo}
            companyName={selectedName}
            busy={busy}
            onRunDive={() => selectedName && runDive(selectedName, false)}
            voiceTranscript={voiceTranscript}
            voiceSpeaking={voiceSpeaking}
          />
          <div className="absolute bottom-5 right-5 flex flex-col items-end gap-3">
            <VapiCall
              publicKey={config.vapi.publicKey}
              assistantId={config.vapi.assistantId}
              onTranscript={handleTranscript}
            />
            <VoiceButton
              onTranscript={handleTranscript}
              disabled={busy}
              lang={lang.bcp47}
            />
          </div>
        </section>

        <aside className="min-w-0 rounded-2xl border border-neutral-800 bg-neutral-900/30 flex flex-col h-[calc(100vh-140px)] sticky top-[84px]">
          <AuditTrail highlightIds={highlightIds} />
        </aside>
      </main>

      <footer className="border-t border-neutral-800 bg-neutral-950 py-3 px-6 text-[11px] text-neutral-500 flex items-center justify-between">
        <div>
          DealDive · built on{" "}
          <span className="text-neutral-300">Vapi · TinyFish · AWS Bedrock · Redis · Insforge · Chainguard</span>
        </div>
        <div className="flex items-center gap-4">
          <span>model-neutral · hash-chained audit · Guild pattern</span>
          <button
            onClick={() => setHighlightIds([])}
            className="hidden"
          >
            _
          </button>
        </div>
      </footer>
    </div>
  );
}
