"use client";

import { Role, SUPPORTED_LANGUAGES } from "@/lib/types";

type Props = {
  role: Role;
  onRoleChange: (r: Role) => void;
  tinyfishBackend: "real" | "mock";
  cacheBackend: "redis" | "memory";
  sensoBackend: "real" | "mock";
  guildUrl: string;
  language: string;
  onLanguageChange: (code: string) => void;
  plannerPromptVersion?: string;
  /** Production without Redis is OK for small demos, but not ideal for rate limits and cache. */
  redisUrlConfigured?: boolean;
  nodeEnv?: string;
  showGuildLink?: boolean;
  /** From GET /api/config (do not use process.env in the browser). */
  diligenceEnabled: boolean;
};

export default function Header({
  role,
  onRoleChange,
  tinyfishBackend,
  cacheBackend,
  sensoBackend,
  guildUrl,
  language,
  onLanguageChange,
  plannerPromptVersion,
  redisUrlConfigured,
  nodeEnv,
  showGuildLink = true,
  diligenceEnabled,
}: Props) {
  const diligence = diligenceEnabled;
  const prodNoRedis =
    nodeEnv === "production" && redisUrlConfigured === false;

  return (
    <header className="sticky top-0 z-20 border-b border-stone-800/80 bg-stone-950/90 backdrop-blur-md">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center gap-4 md:gap-6">
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-9 shrink-0 rounded-lg bg-amber-500/10 border border-amber-500/25 grid place-items-center text-amber-200/90 font-semibold text-sm tracking-tight">
            W
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold tracking-tight text-stone-100">
              Weekend Planner
            </div>
            <div className="text-[11px] text-stone-500 -mt-0.5 truncate">
              Voice-first plan recovery
              {plannerPromptVersion ? ` · ${plannerPromptVersion}` : ""}
            </div>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-2 ml-0 md:ml-2">
          <StatusPill
            label={`cache: ${cacheBackend}`}
            tone={cacheBackend === "redis" ? "live" : "standby"}
          />
          {prodNoRedis && (
            <StatusPill label="prod: in-memory cache" tone="standby" />
          )}
          {diligence && (
            <>
              <StatusPill
                label={`web: ${tinyfishBackend === "real" ? "TinyFish" : "TinyFish · demo data"}`}
                tone={tinyfishBackend === "real" ? "live" : "standby"}
              />
              <StatusPill
                label={`senso: ${sensoBackend === "real" ? "GEO live" : "GEO · demo data"}`}
                tone={sensoBackend === "real" ? "live" : "standby"}
              />
            </>
          )}
        </div>

        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <div className="flex items-center gap-1 bg-stone-900/80 border border-stone-800 rounded-lg p-1">
            <label className="text-[11px] uppercase tracking-wider text-stone-500 px-2">
              Lang
            </label>
            <LanguageSelect value={language} onChange={onLanguageChange} />
          </div>

          <div className="flex items-center gap-1 bg-stone-900/80 border border-stone-800 rounded-lg p-1">
            <label className="text-[11px] uppercase tracking-wider text-stone-500 px-2">
              Plan
            </label>
            <RoleSelect role={role} onChange={onRoleChange} />
          </div>

          {showGuildLink && (
            <a
              href={guildUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-stone-400 hover:text-stone-200 border border-stone-800 rounded-lg px-3 py-2 hover:bg-stone-900/80 transition-colors"
              title="Open Guild.ai workspace"
            >
              Guild ↗
            </a>
          )}
        </div>
      </div>
    </header>
  );
}

function StatusPill({
  label,
  tone,
}: {
  label: string;
  tone: "live" | "standby";
}) {
  const dot = tone === "live" ? "bg-emerald-400" : "bg-amber-400";
  const color = tone === "live" ? "text-emerald-300" : "text-amber-300";
  return (
    <span
      className={`inline-flex items-center gap-2 text-[11px] ${color} bg-stone-900/80 border border-stone-800 rounded-full px-3 py-1`}
    >
      <span className={`size-1.5 rounded-full ${dot} live-dot`} />
      {label}
    </span>
  );
}

function RoleSelect({
  role,
  onChange,
}: {
  role: Role;
  onChange: (r: Role) => void;
}) {
  return (
    <select
      value={role}
      onChange={(e) => onChange(e.target.value as Role)}
      className="bg-transparent text-sm px-2 py-1 outline-none cursor-pointer"
    >
      <option value="analyst">Solo</option>
      <option value="partner">Host</option>
      <option value="compliance">Group admin</option>
    </select>
  );
}

function LanguageSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (code: string) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="bg-transparent text-sm px-2 py-1 outline-none cursor-pointer"
    >
      {SUPPORTED_LANGUAGES.map((l) => (
        <option key={l.code} value={l.code}>
          {l.label}
        </option>
      ))}
    </select>
  );
}

