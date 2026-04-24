"use client";

import { Company } from "@/lib/types";

type Props = {
  companies: Company[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRunDive: (name: string) => void;
  busy: boolean;
};

function riskColor(score?: number) {
  if (score === undefined) return "text-neutral-500 bg-neutral-800";
  if (score < 25) return "text-emerald-300 bg-emerald-500/10 border-emerald-500/30";
  if (score < 50) return "text-amber-300 bg-amber-500/10 border-amber-500/30";
  return "text-rose-300 bg-rose-500/10 border-rose-500/30";
}

function relativeTime(iso?: string) {
  if (!iso) return "never";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return `${Math.max(1, Math.floor(diff))}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function CompanyGrid({
  companies,
  selectedId,
  onSelect,
  onRunDive,
  busy,
}: Props) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-neutral-300">
            Tracked companies
          </h2>
          <p className="text-[11px] text-neutral-500">
            {companies.length} companies · continuously monitored
          </p>
        </div>
        <span className="text-[11px] text-neutral-500 flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-emerald-400 live-dot" />
          live
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2">
        {companies.map((c) => {
          const selected = selectedId === c.id;
          return (
            <button
              key={c.id}
              onClick={() => onSelect(c.id)}
              className={`group text-left rounded-xl border p-3 transition-all ${
                selected
                  ? "bg-neutral-900 border-indigo-500/60 shadow-lg shadow-indigo-500/10"
                  : "bg-neutral-900/40 border-neutral-800 hover:border-neutral-700 hover:bg-neutral-900"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="size-9 shrink-0 rounded-lg bg-neutral-800 grid place-items-center text-[13px] font-semibold text-neutral-300">
                  {c.name.slice(0, 1)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-medium text-sm truncate">{c.name}</div>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded border ${riskColor(c.lastRiskScore)}`}
                    >
                      {c.lastRiskScore ?? "—"}
                    </span>
                  </div>
                  <div className="text-[11px] text-neutral-500 truncate">
                    {c.domain}
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-[10px] text-neutral-600">
                      last scan: {relativeTime(c.lastCheckedAt)}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full transition-opacity ${
                        selected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      } bg-indigo-500/15 text-indigo-300 border border-indigo-500/30`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!busy) onRunDive(c.name);
                      }}
                    >
                      Run dive →
                    </span>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
