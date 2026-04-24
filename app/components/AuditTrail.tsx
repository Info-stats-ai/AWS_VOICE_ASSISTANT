"use client";

import { useEffect, useRef, useState } from "react";
import { AuditEvent } from "@/lib/types";

const ICON: Record<AuditEvent["eventType"], { emoji: string; tone: string }> = {
  "auth.verify": { emoji: "◉", tone: "text-sky-300" },
  "policy.check": { emoji: "▢", tone: "text-indigo-300" },
  "redis.lookup": { emoji: "◇", tone: "text-emerald-300" },
  "redis.write": { emoji: "◆", tone: "text-emerald-300" },
  "tinyfish.search": { emoji: "⟳", tone: "text-fuchsia-300" },
  "tinyfish.fetch": { emoji: "↓", tone: "text-fuchsia-300" },
  "llm.invoke": { emoji: "✦", tone: "text-amber-300" },
  "db.write": { emoji: "▷", tone: "text-neutral-300" },
  "audit.append": { emoji: "▣", tone: "text-neutral-400" },
  "senso.geo.query": { emoji: "◉", tone: "text-cyan-300" },
  "senso.cited.publish": { emoji: "↗", tone: "text-cyan-300" },
};

function shortHash(h: string) {
  return `${h.slice(0, 6)}…${h.slice(-4)}`;
}

function formatDetail(ev: AuditEvent): string {
  const d = ev.detail;
  switch (ev.eventType) {
    case "auth.verify":
      return `${d.name ?? "user"} · role=${d.role ?? "?"}`;
    case "policy.check":
      return `role=${d.role} · tools=${Array.isArray(d.allowed) ? d.allowed.length : "?"}`;
    case "redis.lookup":
      return `${d.key ?? ""}${d.hit ? " · HIT" : " · miss"} · ${d.backend ?? ""}`;
    case "redis.write":
      return `${d.key ?? ""} · ttl=${d.ttl ?? "?"}s · ${d.backend ?? ""}`;
    case "tinyfish.search":
      return `"${d.query ?? ""}" · ${d.backend ?? ""}`;
    case "tinyfish.fetch":
      return `${d.url ?? ""}`;
    case "llm.invoke":
      return `provider=${d.provider} · prompt=${d.promptVersion}`;
    case "db.write":
      return `${d.table} · id=${d.id}`;
    case "senso.geo.query":
      return `${d.company} · ${d.backend} · ${d.citationCount7d ?? "?"} citations/7d`;
    case "senso.cited.publish":
      return `${d.backend === "real" ? "LIVE" : "mock"} · ${d.url}`;
    default:
      return JSON.stringify(d).slice(0, 80);
  }
}

type Props = {
  highlightIds: number[];
};

export default function AuditTrail({ highlightIds }: Props) {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [chainValid, setChainValid] = useState<boolean>(true);
  const listRef = useRef<HTMLDivElement>(null);
  const lastIdRef = useRef<number>(0);

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      try {
        const res = await fetch("/api/audit?limit=60");
        const data = await res.json();
        if (!active) return;
        setEvents(data.events ?? []);
        setChainValid(Boolean(data.chainValid));
        const max = (data.events ?? []).reduce(
          (m: number, e: AuditEvent) => Math.max(m, e.id),
          0,
        );
        lastIdRef.current = max;
      } catch {
        // ignore
      }
    }

    async function poll() {
      try {
        const res = await fetch(`/api/audit?after=${lastIdRef.current}&limit=100`);
        const data = await res.json();
        if (!active) return;
        const newEvents: AuditEvent[] = data.events ?? [];
        if (newEvents.length > 0) {
          setEvents((prev) => [...prev, ...newEvents].slice(-300));
          lastIdRef.current = newEvents.reduce(
            (m, e) => Math.max(m, e.id),
            lastIdRef.current,
          );
        }
        setChainValid(Boolean(data.chainValid));
      } catch {
        // ignore
      }
    }

    loadInitial();
    const t = setInterval(poll, 800);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [events.length]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-neutral-500">
            Audit trail
          </div>
          <div className="text-xs text-neutral-400 mt-0.5 flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-emerald-400 live-dot" />
            hash-chained · Guild pattern
          </div>
        </div>
        <div
          className={`text-[10px] px-2 py-1 rounded-full border ${
            chainValid
              ? "text-emerald-300 border-emerald-500/30 bg-emerald-500/5"
              : "text-rose-300 border-rose-500/30 bg-rose-500/5"
          }`}
          title={chainValid ? "Hash chain intact" : "Hash chain broken"}
        >
          {chainValid ? "✓ chain valid" : "✗ chain broken"}
        </div>
      </div>

      <div
        ref={listRef}
        className="scroll-dark flex-1 overflow-y-auto px-3 py-2 font-mono text-[11px] leading-relaxed"
      >
        {events.length === 0 && (
          <div className="text-neutral-600 px-1 py-4 text-center">
            No audit events yet. Run a dive.
          </div>
        )}
        {events.map((ev) => {
          const ic = ICON[ev.eventType];
          const highlight = highlightIds.includes(ev.id);
          return (
            <div
              key={ev.id}
              className={`slide-in flex items-start gap-2 px-2 py-1.5 rounded ${
                highlight ? "bg-indigo-500/10" : "hover:bg-neutral-900/60"
              }`}
            >
              <span className="text-neutral-600 shrink-0 w-[62px]">
                {new Date(ev.ts).toLocaleTimeString([], {
                  hour12: false,
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </span>
              <span className={`${ic?.tone ?? "text-neutral-400"} shrink-0`}>
                {ic?.emoji ?? "·"}
              </span>
              <span className="shrink-0 text-neutral-300">{ev.eventType}</span>
              <span className="text-neutral-500 truncate">
                {formatDetail(ev)}
              </span>
              <span
                className="ml-auto text-neutral-700 shrink-0"
                title={`hash: ${ev.thisHash}`}
              >
                {shortHash(ev.thisHash)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
