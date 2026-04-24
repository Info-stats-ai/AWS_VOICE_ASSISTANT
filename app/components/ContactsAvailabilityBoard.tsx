"use client";

import { useCallback, useEffect, useState } from "react";
import type { Role } from "@/lib/types";

type RosterRow = {
  id: string;
  displayName: string;
  neighborhood?: string;
  interestsSummary: string;
  channelSummary: string;
  busynessScore: number;
  busyBlocks: number;
  availabilityLine: string;
  matchQuality: "open" | "mixed" | "tight";
};

type Payload = {
  ok: boolean;
  timeZone?: string;
  from?: string;
  to?: string;
  googleOAuthEnvReady?: boolean;
  connection?: string;
  contacts?: RosterRow[];
  error?: string;
};

function connectionBadge(p: Payload): { label: string; className: string } {
  if (p.googleOAuthEnvReady && p.connection === "oauth_configured") {
    return {
      label: "Google · link ready",
      className: "border-emerald-800/50 text-emerald-200/90 bg-emerald-950/25",
    };
  }
  return {
    label: "Calendar",
    className: "border-stone-700 text-stone-400 bg-stone-950/40",
  };
}

function qualityLabel(q: RosterRow["matchQuality"]): string {
  if (q === "open") return "Open";
  if (q === "mixed") return "Mixed";
  return "Tight";
}

type Props = {
  userId: string;
  role: Role;
  defaultTimeZone: string;
};

export default function ContactsAvailabilityBoard({
  userId,
  role,
  defaultTimeZone,
}: Props) {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const q = new URLSearchParams({ userId, timeZone: defaultTimeZone });
      const res = await fetch(`/api/contacts/calendar-roster?${q}`);
      const j = (await res.json()) as Payload;
      if (!res.ok || !j.ok) {
        setErr(j.error ?? "Could not load roster.");
        setData(null);
      } else {
        setData(j);
      }
    } catch {
      setErr("Network error.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [userId, defaultTimeZone]);

  useEffect(() => {
    void load();
  }, [load]);

  const canConnect = role === "partner";
  const oauthUrl = `/api/calendar/oauth/google/start?userId=${encodeURIComponent(userId)}`;
  const badge = data ? connectionBadge(data) : null;
  const freeMeter = (row: RosterRow) =>
    Math.round(Math.max(0, Math.min(1, 1 - row.busynessScore)) * 100);

  return (
    <section className="rounded-2xl border border-stone-800/90 bg-stone-900/20 shadow-sm shadow-black/10 overflow-hidden">
      <div className="px-5 py-4 border-b border-stone-800/80 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-stone-500 mb-1">
            People & availability
          </p>
          <h2 className="text-base font-semibold tracking-tight text-stone-100">
            Who has room on their calendar
          </h2>
          <p className="text-xs text-stone-500 mt-1.5 max-w-xl leading-relaxed">
            Suggested availability for the next seven days. Link Google Calendar when you are ready to refine your own schedule.
          </p>
        </div>
        <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
          {badge && (
            <span
              className={`text-[10px] px-2.5 py-1 rounded-md border tabular-nums w-fit ${badge.className}`}
            >
              {badge.label}
            </span>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="text-[11px] px-2.5 py-1.5 rounded-md border border-stone-700 text-stone-400 hover:text-stone-200 hover:border-stone-600 disabled:opacity-40 transition-colors"
            >
              {loading ? "Refreshing…" : "Refresh"}
            </button>
            {canConnect && data?.googleOAuthEnvReady && (
              <a
                href={oauthUrl}
                className="text-[11px] px-2.5 py-1.5 rounded-md font-medium bg-amber-500/10 border border-amber-500/25 text-amber-100/95 hover:bg-amber-500/15 transition-colors text-center"
              >
                Connect your Google Calendar
              </a>
            )}
          </div>
        </div>
      </div>

      {data?.from && data?.to && (
        <p className="px-5 py-2 text-[10px] text-stone-600 border-b border-stone-800/60 tabular-nums">
          Window {data.from} → {data.to} · {data.timeZone}
        </p>
      )}

      <div className="p-5">
        {loading && (
          <div className="space-y-3" aria-busy="true">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-stone-900/60 border border-stone-800/50 animate-pulse" />
            ))}
          </div>
        )}

        {!loading && err && (
          <p className="text-sm text-stone-400 text-center py-8">{err}</p>
        )}

        {!loading && !err && data?.contacts && data.contacts.length === 0 && (
          <p className="text-sm text-stone-500 text-center py-8">
            No contacts yet. Add friends in the sidebar or refresh after importing.
          </p>
        )}

        {!loading && !err && data?.contacts && data.contacts.length > 0 && (
          <ul className="divide-y divide-stone-800/80 border border-stone-800/60 rounded-xl overflow-hidden">
            {data.contacts.map((row) => (
              <li
                key={row.id}
                className="px-4 py-3.5 bg-stone-950/25 hover:bg-stone-900/40 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-stone-100">{row.displayName}</span>
                      <span className="text-[10px] text-stone-600 tabular-nums">
                        {qualityLabel(row.matchQuality)} · {row.busyBlocks} busy blocks
                      </span>
                    </div>
                    {row.neighborhood && (
                      <p className="text-[11px] text-stone-500 mt-1">{row.neighborhood}</p>
                    )}
                    <p className="text-xs text-stone-400 mt-2 leading-relaxed">{row.availabilityLine}</p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-500">
                      <span>
                        <span className="text-stone-600">Activities · </span>
                        {row.interestsSummary}
                      </span>
                      <span>
                        <span className="text-stone-600">Channels · </span>
                        {row.channelSummary}
                      </span>
                    </div>
                  </div>
                  <div className="sm:w-36 shrink-0 space-y-1">
                    <div className="flex justify-between text-[10px] text-stone-600">
                      <span>Open time</span>
                      <span className="tabular-nums text-stone-500">{freeMeter(row)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-stone-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-500/45 transition-[width]"
                        style={{ width: `${freeMeter(row)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

      </div>
    </section>
  );
}
