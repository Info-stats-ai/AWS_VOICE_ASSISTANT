"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Header from "./components/Header";
import PlanView from "./components/PlanView";
import PlaceResults from "./components/PlaceResults";
import FriendsList from "./components/FriendsList";
import InviteFlow from "./components/InviteFlow";
import AvailabilityPanel from "./components/AvailabilityPanel";
import ActivityFeed from "./components/ActivityFeed";
import OutreachPanel from "./components/OutreachPanel";
import FriendRecommendationsCard, {
  type FriendRecommendationView,
} from "./components/FriendRecommendationsCard";
import ContactsAvailabilityBoard from "./components/ContactsAvailabilityBoard";
import VoiceButton from "./components/VoiceButton";
import VapiCall from "./components/VapiCall";
import {
  isDiligenceEnabled,
  LLMProvider,
  Role,
  languageByCode,
  LocalPlace,
} from "@/lib/types";
import type { Plan } from "@/lib/planner";

type Config = {
  defaultProvider: LLMProvider;
  providersAvailable: { bedrock: boolean; openai: boolean };
  cacheBackend: "redis" | "memory";
  tinyfishBackend?: "real" | "mock";
  sensoBackend?: "real" | "mock";
  vapi: { publicKey: string | null; assistantId: string | null };
  guildWorkspace: string;
  featureFlags?: { diligenceEnabled?: boolean };
  plannerPromptVersion?: string;
  redisUrlConfigured?: boolean;
  redisRequiredInProd?: boolean;
  nodeEnv?: string;
  cosmoRouterConfigured?: boolean;
  cosmoRouterApiKeyConfigured?: boolean;
  supergraphOperations?: string[];
  channelSubgraphs?: {
    facebook: string;
    whatsapp: string;
    sms: string;
    weekend?: string;
  };
  cosmoRouterLocalGraphql?: string;
  calendar?: {
    syntheticDefault: boolean;
    googleOAuthEnvReady: boolean;
    defaultTimeZone: string;
    statusPath: string;
    freeBusyPath: string;
    googleOAuthStartPath: string;
  };
};

const USER_BY_ROLE: Record<Role, string> = {
  analyst: "u_omkar",
  partner: "u_marcus",
  compliance: "u_priya",
};

const PLANNER_MARKERS =
  /\b(plan|weekend|what should|suggest|activities|bored|nothing to do|free time|day off|recover|chill|hang out|fun|things to do)\b/i;

const DILIGENCE_MARKERS =
  /\b(diligen|dive|invest|memo|brief|funding|series|valuation|stock|acqui|m&a|pe|vc|venture|equity|ipo)\b/i;

/** Availability / hangout matching — drives friend ranking + dual response. */
const FRIEND_AVAILABILITY_MARKERS =
  /\b(who'?s free|who is free|anyone free|who can meet|available for|free for|free right now|grab coffee|coffee right now|hang out (right )?now|meet up (right )?now)\b/i;

function classifyIntent(
  transcript: string,
  diligenceEnabled: boolean,
): "planner" | "diligence" {
  if (diligenceEnabled && DILIGENCE_MARKERS.test(transcript)) {
    return "diligence";
  }
  return "planner";
}

export default function DashboardPage() {
  const [config, setConfig] = useState<Config | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [places, setPlaces] = useState<Record<string, LocalPlace[]>>({});
  const [spokenSummary, setSpokenSummary] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState<Role>("analyst");
  const [provider, setProvider] = useState<LLMProvider>("mock");
  const [language, setLanguage] = useState<string>("en");
  const [voiceTranscript, setVoiceTranscript] = useState<string | null>(null);
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "places" | "friends" | "activity" | "outreach"
  >("places");
  // Text input state
  const [textInput, setTextInput] = useState("");
  const [friendRec, setFriendRec] = useState<FriendRecommendationView | null>(null);
  const [recBusy, setRecBusy] = useState(false);

  const lang = languageByCode(language);
  const abortRef = useRef<AbortController | null>(null);
  const diligenceEnabled = config?.featureFlags?.diligenceEnabled ?? false;
  const userId = USER_BY_ROLE[role];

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
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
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

  const runPlanner = useCallback(
    async (transcript: string, speakResult = false) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setBusy(true);
      setPlan(null);
      setPlaces({});
      setSpokenSummary(null);

      let lat: number | undefined;
      let lon: number | undefined;
      if (
        /\b(near me|around me|close to me|near here)\b/i.test(transcript) &&
        typeof navigator !== "undefined" &&
        navigator.geolocation
      ) {
        const pos = await new Promise<GeolocationPosition | null>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (p) => resolve(p),
            () => resolve(null),
            { timeout: 10000, maximumAge: 120000, enableHighAccuracy: false },
          );
        });
        if (pos) {
          lat = pos.coords.latitude;
          lon = pos.coords.longitude;
        }
      }

      try {
        const res = await fetch("/api/plan", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            transcript,
            userId,
            mode: "solo",
            language,
            lat,
            lon,
            provider,
          }),
        });
        const data = await res.json();
        if (data.ok && data.plan) {
          setPlan(data.plan as Plan);
          setPlaces(data.places ?? {});
          setSpokenSummary(data.spokenSummary ?? null);
          if (speakResult && data.spokenSummary) speak(data.spokenSummary);
        }
      } catch {
        // aborted or network
      } finally {
        setBusy(false);
      }
    },
    [userId, language, provider, speak],
  );

  const runFriendRecommendations = useCallback(
    async (transcript: string, speakResult: boolean) => {
      setRecBusy(true);
      setFriendRec(null);
      try {
        const tz = config?.calendar?.defaultTimeZone ?? "America/Los_Angeles";
        const res = await fetch("/api/recommendations", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            userId,
            transcript,
            timeZone: tz,
            language,
            blendImported: true,
          }),
        });
        const data = await res.json();
        if (data.ok) {
          const view: FriendRecommendationView = {
            spoken: data.spoken,
            screen: data.screen,
            highlights: data.highlights ?? [],
            dataMode: data.dataMode,
            calendarMode: data.metadata?.calendarMode ?? "synthetic",
            recommendations: data.recommendations ?? [],
          };
          setFriendRec(view);
          if (speakResult && data.spoken) speak(data.spoken);
        }
      } catch {
        // network
      } finally {
        setRecBusy(false);
      }
    },
    [userId, language, speak, config?.calendar?.defaultTimeZone],
  );

  const handleTranscript = useCallback(
    (text: string) => {
      setVoiceTranscript(text);
      const intent = classifyIntent(text, diligenceEnabled);
      if (intent === "diligence") {
        return;
      }
      if (FRIEND_AVAILABILITY_MARKERS.test(text)) {
        void runFriendRecommendations(text, true);
        return;
      }
      if (intent === "planner") {
        void runPlanner(text, true);
      }
    },
    [diligenceEnabled, runPlanner, runFriendRecommendations],
  );

  function handleTextSubmit(e: React.FormEvent) {
    e.preventDefault();
    const t = textInput.trim();
    if (!t) return;
    setTextInput("");
    handleTranscript(t);
  }

  if (!config) {
    return (
      <div className="min-h-screen grid place-items-center bg-stone-950 text-stone-500 text-sm">
        Loading…
      </div>
    );
  }

  // Collect all places into a flat array for the Places tab
  const allPlaces = Object.values(places).flat();

  return (
    <div className="min-h-screen flex flex-col bg-stone-950 text-stone-100">
      <Header
        role={role}
        onRoleChange={setRole}
        tinyfishBackend={config.tinyfishBackend ?? "mock"}
        cacheBackend={config.cacheBackend}
        sensoBackend={config.sensoBackend ?? "mock"}
        guildUrl={config.guildWorkspace}
        language={language}
        onLanguageChange={setLanguage}
        plannerPromptVersion={config.plannerPromptVersion}
        redisUrlConfigured={config.redisUrlConfigured}
        nodeEnv={config.nodeEnv}
        showGuildLink={diligenceEnabled}
        diligenceEnabled={diligenceEnabled}
      />

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6">
        {/* Desktop: 2-column layout */}
        <div className="hidden lg:grid lg:grid-cols-[280px_minmax(0,1fr)] gap-5">
          {/* Left sidebar: Friends + Availability */}
          <aside className="flex flex-col gap-5 min-w-0">
            <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 p-4">
              <FriendsList userId={userId} />
            </div>
            <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 p-4">
              <AvailabilityPanel userId={userId} />
            </div>
            {plan && (
              <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 p-4">
                <InviteFlow planId={plan.id} userId={userId} />
              </div>
            )}
            <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 p-4">
              <OutreachPanel userId={userId} plan={plan} onSpeak={speak} />
            </div>
            <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 p-4">
              <ActivityFeed userId={userId} />
            </div>
          </aside>

          {/* Center: Plan + Voice + Places */}
          <section className="min-w-0 flex flex-col gap-5">
            <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 px-5 py-4 relative shadow-sm shadow-black/20">
              <PlanView
                plan={plan}
                places={places}
                busy={busy}
                spokenSummary={spokenSummary}
                voiceSpeaking={voiceSpeaking}
              />

              {/* Voice + text input */}
              <div className="mt-5 flex items-end gap-3 border-t border-stone-800/80 pt-4">
                <form onSubmit={handleTextSubmit} className="flex-1 flex gap-2">
                  <input
                    type="text"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Describe your plans or ask for suggestions…"
                    disabled={busy || recBusy}
                    className="flex-1 bg-stone-900/60 border border-stone-800 rounded-lg px-4 py-2.5 text-sm text-stone-100 placeholder:text-stone-600 outline-none focus:border-stone-600 focus:ring-1 focus:ring-stone-700/50 disabled:opacity-40"
                  />
                  <button
                    type="submit"
                    disabled={busy || recBusy || !textInput.trim()}
                    className="px-4 py-2.5 rounded-lg bg-amber-500/12 border border-amber-500/25 text-amber-100/95 text-sm font-medium hover:bg-amber-500/18 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    Plan
                  </button>
                </form>
                <VapiCall
                  publicKey={config.vapi.publicKey}
                  assistantId={config.vapi.assistantId}
                  onTranscript={handleTranscript}
                />
                <VoiceButton
                  onTranscript={handleTranscript}
                  disabled={busy || recBusy}
                  lang={lang.bcp47}
                />
              </div>
            </div>

            <ContactsAvailabilityBoard
              userId={userId}
              role={role}
              defaultTimeZone={config.calendar?.defaultTimeZone ?? "America/Los_Angeles"}
            />

            <FriendRecommendationsCard payload={friendRec} busy={recBusy} />

            {/* Voice transcript */}
            {voiceTranscript && (
              <div className="rounded-xl border border-amber-500/15 bg-amber-500/[0.04] px-4 py-3 text-sm flex items-start gap-3">
                <span className="size-2 rounded-full bg-amber-400/90 mt-1.5 live-dot" />
                <div className="flex-1">
                  <div className="text-[10px] uppercase tracking-wider text-amber-200/80 mb-1">
                    {voiceSpeaking ? "Speaking…" : "Voice transcript"}
                  </div>
                  <div className="text-stone-100">{voiceTranscript}</div>
                </div>
              </div>
            )}

            {/* Inline places */}
            {allPlaces.length > 0 && (
              <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 p-4">
                <h3 className="text-sm font-medium text-stone-300 mb-3">Nearby places</h3>
                <PlaceResults places={allPlaces} />
              </div>
            )}

            {/* Gated diligence components */}
            {diligenceEnabled && <DiligenceGate />}
          </section>
        </div>

        {/* Tablet: 2-column layout */}
        <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_300px] gap-5 lg:hidden">
          <section className="min-w-0 flex flex-col gap-5">
            <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 px-5 py-4 relative">
              <PlanView
                plan={plan}
                places={places}
                busy={busy}
                spokenSummary={spokenSummary}
                voiceSpeaking={voiceSpeaking}
              />
              <div className="mt-5 flex items-end gap-3 border-t border-stone-800/80 pt-4">
                <form onSubmit={handleTextSubmit} className="flex-1 flex gap-2">
                  <input
                    type="text"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Describe your plans…"
                    disabled={busy || recBusy}
                    className="flex-1 bg-stone-900/60 border border-stone-800 rounded-lg px-4 py-2.5 text-sm text-stone-100 placeholder:text-stone-600 outline-none focus:border-stone-600 disabled:opacity-40"
                  />
                  <button
                    type="submit"
                    disabled={busy || recBusy || !textInput.trim()}
                    className="px-4 py-2.5 rounded-lg bg-amber-500/12 border border-amber-500/25 text-amber-100/95 text-sm font-medium hover:bg-amber-500/18 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    Plan
                  </button>
                </form>
                <VoiceButton
                  onTranscript={handleTranscript}
                  disabled={busy || recBusy}
                  lang={lang.bcp47}
                />
              </div>
            </div>
            <ContactsAvailabilityBoard
              userId={userId}
              role={role}
              defaultTimeZone={config.calendar?.defaultTimeZone ?? "America/Los_Angeles"}
            />
            <FriendRecommendationsCard payload={friendRec} busy={recBusy} />
            {voiceTranscript && (
              <div className="rounded-xl border border-amber-500/15 bg-amber-500/[0.04] px-4 py-3 text-sm flex items-start gap-3">
                <span className="size-2 rounded-full bg-amber-400/90 mt-1.5 live-dot" />
                <div className="flex-1">
                  <div className="text-[10px] uppercase tracking-wider text-amber-200/80 mb-1">
                    {voiceSpeaking ? "Speaking…" : "Voice transcript"}
                  </div>
                  <div className="text-neutral-100">{voiceTranscript}</div>
                </div>
              </div>
            )}
          </section>
          <aside className="flex flex-col gap-5 min-w-0">
            <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 p-4">
              <FriendsList userId={userId} />
            </div>
            <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 p-4">
              <OutreachPanel userId={userId} plan={plan} onSpeak={speak} />
            </div>
            {allPlaces.length > 0 && (
              <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 p-4">
                <h3 className="text-sm font-semibold text-neutral-300 mb-3">Places</h3>
                <PlaceResults places={allPlaces} compact />
              </div>
            )}
          </aside>
        </div>

        {/* Mobile: stacked layout */}
        <div className="flex flex-col gap-5 md:hidden">
          {/* Voice + text input */}
          <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 px-4 py-4">
            <div className="flex items-end gap-3">
              <form onSubmit={handleTextSubmit} className="flex-1 flex gap-2">
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="What should we do this weekend?"
                  disabled={busy || recBusy}
                  className="flex-1 bg-stone-900/60 border border-stone-800 rounded-lg px-3 py-2 text-sm text-stone-100 placeholder:text-stone-600 outline-none focus:border-stone-600 disabled:opacity-40"
                />
                <button
                  type="submit"
                  disabled={busy || recBusy || !textInput.trim()}
                  className="px-3 py-2 rounded-lg bg-amber-500/12 border border-amber-500/25 text-amber-100/95 text-sm font-medium hover:bg-amber-500/18 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Go
                </button>
              </form>
              <VoiceButton
                onTranscript={handleTranscript}
                disabled={busy || recBusy}
                lang={lang.bcp47}
              />
            </div>
          </div>

          {voiceTranscript && (
            <div className="rounded-xl border border-amber-500/15 bg-amber-500/[0.04] px-4 py-3 text-sm flex items-start gap-3">
              <span className="size-2 rounded-full bg-amber-400/90 mt-1.5 live-dot" />
              <div className="flex-1">
                <div className="text-[10px] uppercase tracking-wider text-amber-200/80 mb-1">
                  {voiceSpeaking ? "Speaking…" : "Voice transcript"}
                </div>
                <div className="text-neutral-100">{voiceTranscript}</div>
              </div>
            </div>
          )}

          <ContactsAvailabilityBoard
            userId={userId}
            role={role}
            defaultTimeZone={config.calendar?.defaultTimeZone ?? "America/Los_Angeles"}
          />

          <FriendRecommendationsCard payload={friendRec} busy={recBusy} />

          {/* Plan view */}
          <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 px-4 py-4">
            <PlanView
              plan={plan}
              places={places}
              busy={busy}
              spokenSummary={spokenSummary}
              voiceSpeaking={voiceSpeaking}
            />
          </div>

          {/* Tabbed bottom section */}
          <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 overflow-hidden">
            <div className="flex border-b border-stone-800/80">
              {(["places", "friends", "activity", "outreach"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 px-4 py-2.5 text-xs font-medium transition-colors ${
                    activeTab === tab
                      ? "text-amber-200/90 border-b-2 border-amber-500/60 bg-amber-500/[0.07]"
                      : "text-neutral-500 hover:text-neutral-300"
                  }`}
                >
                  {tab === "places"
                    ? "Places"
                    : tab === "friends"
                      ? "Friends"
                      : tab === "activity"
                        ? "Activity"
                        : "Outreach"}
                </button>
              ))}
            </div>
            <div className="p-4">
              {activeTab === "places" && (
                allPlaces.length > 0 ? (
                  <PlaceResults places={allPlaces} compact />
                ) : (
                  <div className="text-xs text-stone-500 py-4 text-center">
                    Places will appear after generating a plan.
                  </div>
                )
              )}
              {activeTab === "friends" && <FriendsList userId={userId} />}
              {activeTab === "activity" && <ActivityFeed userId={userId} />}
              {activeTab === "outreach" && (
                <OutreachPanel userId={userId} plan={plan} onSpeak={speak} />
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/** Placeholder for gated diligence components — only rendered when FEATURE_DILIGENCE_ENABLED */
function DiligenceGate() {
  return (
    <div className="rounded-2xl border border-stone-800/90 bg-stone-900/25 p-4">
      <div className="text-[10px] uppercase tracking-wider text-stone-500 mb-2">
        Diligence (optional)
      </div>
      <p className="text-xs text-stone-500 leading-relaxed">
        Legacy DealDive flow is available when this flag is on. Use phrasing like
        &quot;Do diligence on Anthropic&quot; to access it.
      </p>
    </div>
  );
}
