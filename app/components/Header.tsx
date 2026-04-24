"use client";

import { LLMProvider, Role, SUPPORTED_LANGUAGES } from "@/lib/types";

type Props = {
  role: Role;
  onRoleChange: (r: Role) => void;
  provider: LLMProvider;
  onProviderChange: (p: LLMProvider) => void;
  providerAvailable: { bedrock: boolean; openai: boolean };
  tinyfishBackend: "real" | "mock";
  cacheBackend: "redis" | "memory";
  sensoBackend: "real" | "mock";
  guildUrl: string;
  language: string;
  onLanguageChange: (code: string) => void;
};

export default function Header({
  role,
  onRoleChange,
  provider,
  onProviderChange,
  providerAvailable,
  tinyfishBackend,
  cacheBackend,
  sensoBackend,
  guildUrl,
  language,
  onLanguageChange,
}: Props) {
  return (
    <header className="sticky top-0 z-20 border-b border-neutral-800 bg-neutral-950/80 backdrop-blur">
      <div className="max-w-[1600px] mx-auto px-6 py-4 flex items-center gap-6">
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500 grid place-items-center text-white font-bold shadow-lg shadow-indigo-500/20">
            D
          </div>
          <div>
            <div className="text-[15px] font-semibold tracking-tight">
              DealDive
            </div>
            <div className="text-[11px] text-neutral-500 -mt-0.5">
              Governed AI diligence for investors
            </div>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-2 ml-2">
          <StatusPill
            label={`cache: ${cacheBackend}`}
            tone={cacheBackend === "redis" ? "live" : "mock"}
          />
          <StatusPill
            label={`web: ${tinyfishBackend === "real" ? "TinyFish" : "TinyFish·mock"}`}
            tone={tinyfishBackend === "real" ? "live" : "mock"}
          />
          <StatusPill
            label={`senso: ${sensoBackend === "real" ? "GEO live" : "GEO·mock"}`}
            tone={sensoBackend === "real" ? "live" : "mock"}
          />
        </div>

        <div className="ml-auto flex items-center gap-2">
          <div className="flex items-center gap-1 bg-neutral-900 border border-neutral-800 rounded-lg p-1">
            <label className="text-[11px] uppercase tracking-wider text-neutral-500 px-2">
              Lang
            </label>
            <LanguageSelect value={language} onChange={onLanguageChange} />
          </div>

          <div className="flex items-center gap-1 bg-neutral-900 border border-neutral-800 rounded-lg p-1">
            <label className="text-[11px] uppercase tracking-wider text-neutral-500 px-2">
              Role
            </label>
            <RoleSelect role={role} onChange={onRoleChange} />
          </div>

          <div className="flex items-center gap-1 bg-neutral-900 border border-neutral-800 rounded-lg p-1">
            <label className="text-[11px] uppercase tracking-wider text-neutral-500 px-2">
              Model
            </label>
            <ProviderSelect
              provider={provider}
              onChange={onProviderChange}
              available={providerAvailable}
            />
          </div>

          <a
            href={guildUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[11px] text-neutral-400 hover:text-white border border-neutral-800 rounded-lg px-3 py-2 hover:bg-neutral-900 transition-colors"
            title="Open Guild.ai workspace"
          >
            Guild ↗
          </a>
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
  tone: "live" | "mock";
}) {
  const dot =
    tone === "live" ? "bg-emerald-400" : "bg-amber-400";
  const color =
    tone === "live" ? "text-emerald-300" : "text-amber-300";
  return (
    <span
      className={`inline-flex items-center gap-2 text-[11px] ${color} bg-neutral-900 border border-neutral-800 rounded-full px-3 py-1`}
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
      <option value="analyst">Analyst</option>
      <option value="partner">Partner</option>
      <option value="compliance">Compliance</option>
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

function ProviderSelect({
  provider,
  onChange,
  available,
}: {
  provider: LLMProvider;
  onChange: (p: LLMProvider) => void;
  available: { bedrock: boolean; openai: boolean };
}) {
  return (
    <select
      value={provider}
      onChange={(e) => onChange(e.target.value as LLMProvider)}
      className="bg-transparent text-sm px-2 py-1 outline-none cursor-pointer"
    >
      <option value="bedrock">
        Bedrock (Claude 3.5) {available.bedrock ? "" : "— not configured"}
      </option>
      <option value="openai">
        OpenAI {available.openai ? "" : "— not configured"}
      </option>
      <option value="mock">Mock (demo)</option>
    </select>
  );
}
