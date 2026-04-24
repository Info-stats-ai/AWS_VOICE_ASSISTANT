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
  "localguide.nominatim": { emoji: "◎", tone: "text-teal-300" },
  "wundergraph.route": { emoji: "⎇", tone: "text-violet-300" },
  // Planner events
  "planner.generate": { emoji: "✦", tone: "text-indigo-300" },
  "planner.cache.hit": { emoji: "◇", tone: "text-emerald-300" },
  "planner.cache.write": { emoji: "◆", tone: "text-emerald-300" },
  "places.search": { emoji: "◎", tone: "text-teal-300" },
  "contact.add": { emoji: "+", tone: "text-sky-300" },
  "contact.remove": { emoji: "−", tone: "text-rose-300" },
  "invite.create": { emoji: "→", tone: "text-amber-300" },
  "invite.accept": { emoji: "✓", tone: "text-emerald-300" },
  "invite.decline": { emoji: "✗", tone: "text-rose-300" },
  "invite.expire": { emoji: "○", tone: "text-neutral-400" },
  "availability.optin": { emoji: "▶", tone: "text-emerald-300" },
  "availability.optout": { emoji: "■", tone: "text-neutral-400" },
  "availability.query": { emoji: "◇", tone: "text-sky-300" },
  "ratelimit.exceeded": { emoji: "⚠", tone: "text-rose-300" },
  "outreach.preview": { emoji: "✉", tone: "text-stone-300" },
  "outreach.simulate": { emoji: "⎘", tone: "text-stone-400" },
  "synthetic.contacts": { emoji: "◎", tone: "text-amber-300/90" },
  "import.preview": { emoji: "↓", tone: "text-sky-300" },
  "calendar.status.query": { emoji: "◷", tone: "text-violet-300" },
  "calendar.freebusy.synthetic": { emoji: "▦", tone: "text-violet-200" },
  "calendar.oauth.start": { emoji: "◈", tone: "text-blue-300" },
  "calendar.oauth.callback": { emoji: "✓", tone: "text-blue-200" },
  "friends.recommend": { emoji: "★", tone: "text-amber-200" },
  "calendar.roster.view": { emoji: "▤", tone: "text-violet-300/90" },
};

function shortHash(h: string) {
  return `${h.slice(0, 6)}…${h.slice(-4)}`;
}

/** Human-readable event type for the activity log (avoids raw policy/event ids in UI). */
function formatEventTypeForUi(type: string): string {
  if (type === "synthetic.contacts") return "contacts.sample_roster";
  if (type === "calendar.freebusy.synthetic") return "calendar.freebusy.sample";
  return type;
}

function formatDataModeDetail(mode: unknown): string {
  const m = typeof mode === "string" ? mode.toLowerCase() : "";
  if (m === "synthetic") return "preview";
  return String(mode ?? "");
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
    case "llm.invoke": {
      const p =
        d.provider === "mock" || d.provider === undefined ? "local" : d.provider;
      return `provider=${p} · prompt=${d.promptVersion}`;
    }
    case "db.write":
      return `${d.table} · id=${d.id}`;
    case "senso.geo.query":
      return `${d.company} · ${d.backend} · ${d.citationCount7d ?? "?"} citations/7d`;
    case "senso.cited.publish":
      return `${d.backend === "real" ? "LIVE" : "sample"} · ${d.url}`;
    case "localguide.nominatim":
      return `"${d.q}" · ${d.count} · ${d.backend}`;
    case "wundergraph.route":
      if (d.target === "cosmo-proxy")
        return `proxy · ${d.operation ?? "?"}`;
      return `${d.operation ?? ""}`;
    // Planner events
    case "planner.generate": {
      const prov =
        d.provider === "mock" || d.provider === undefined ? "local" : d.provider;
      return `plan=${d.planId ?? "?"} · ${prov} · ${d.mode ?? "solo"}`;
    }
    case "planner.cache.hit":
      return `key=${d.key ?? "?"}`;
    case "planner.cache.write":
      return `key=${d.key ?? ""} · ttl=${d.ttl ?? "?"}s`;
    case "places.search":
      return `"${d.query ?? ""}" · ${d.count ?? 0} results`;
    case "contact.add":
      return `${d.displayName ?? "?"} · email=${d.hasEmail ? "yes" : "no"}`;
    case "contact.remove":
      return `contactId=${d.contactId ?? "?"}`;
    case "invite.create":
      return `plan=${d.planId ?? "?"} · contact=${d.contactId ?? "?"}`;
    case "invite.accept":
      return `plan=${d.planId ?? "?"} · token=${d.token ?? "?"}`;
    case "invite.decline":
      return `plan=${d.planId ?? "?"} · token=${d.token ?? "?"}`;
    case "invite.expire":
      return `invite=${d.inviteId ?? "?"} · token=${d.token ?? "?"}`;
    case "availability.optin":
      return `user=${d.userId ?? "?"}`;
    case "availability.optout":
      return `user=${d.userId ?? "?"}`;
    case "availability.query":
      return `target=${d.targetUserId ?? "?"}`;
    case "outreach.preview":
      return `${d.previews ?? "?"} previews · session=${d.sessionId ?? "?"}`;
    case "outreach.simulate":
      return `${d.channel ?? "?"} → ${d.recipientLabel ?? "?"} · ${d.status ?? "?"}`;
    case "synthetic.contacts":
      return `count=${d.count ?? "?"} · ${d.backend ?? ""}`;
    case "import.preview":
      return `${d.format ?? "?"} · rows=${d.rowCount ?? "?"} · valid=${d.validRows ?? "?"}`;
    case "calendar.status.query":
      return `tz=${d.timeZone ?? "?"} · oauth=${d.oauthEnvReady ? "ready" : "off"}`;
    case "calendar.freebusy.synthetic":
      return `${d.cached ? "cache · " : ""}blocks=${d.busyBlocks ?? "?"} · score=${d.score ?? "?"}`;
    case "calendar.oauth.start":
      return `${d.provider ?? "google"}`;
    case "calendar.oauth.callback":
      return `${d.stage ?? "?"}${d.error ? ` · ${d.error}` : ""}`;
    case "friends.recommend":
      return `top=${d.top ?? "?"} · n=${d.count ?? "?"} · ${formatDataModeDetail(d.dataMode)}`;
    case "calendar.roster.view":
      return `n=${d.count ?? "?"} · ${d.from ?? "?"}→${d.to ?? "?"}`;
    case "ratelimit.exceeded":
      return `category=${d.category ?? "?"} · user=${d.userId ?? "?"}`;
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
        const raw: AuditEvent[] = data.events ?? [];
        const byId = new Map<number, AuditEvent>();
        for (const e of raw) byId.set(e.id, e);
        const initial = Array.from(byId.values()).sort((a, b) => a.id - b.id);
        setEvents(initial);
        setChainValid(Boolean(data.chainValid));
        lastIdRef.current = initial.reduce((m, e) => Math.max(m, e.id), 0);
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
          setEvents((prev) => {
            const byId = new Map<number, AuditEvent>();
            for (const e of prev) byId.set(e.id, e);
            for (const e of newEvents) byId.set(e.id, e);
            return Array.from(byId.values())
              .sort((a, b) => a.id - b.id)
              .slice(-300);
          });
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
            Activity log
          </div>
          <div className="text-xs text-neutral-500 mt-0.5">
            Recent policy and system events
          </div>
        </div>
        {!chainValid && (
          <div
            className="text-[10px] px-2 py-1 rounded-full border text-rose-300 border-rose-500/30 bg-rose-500/5"
            title="Verification issue"
          >
            Log integrity warning
          </div>
        )}
      </div>

      <div
        ref={listRef}
        className="scroll-dark flex-1 overflow-y-auto px-3 py-2 font-mono text-[11px] leading-relaxed"
      >
        {events.length === 0 && (
          <div className="text-neutral-600 px-1 py-4 text-center">
            No audit events yet. Generate a plan to see events.
          </div>
        )}
        {events.map((ev) => {
          const ic = ICON[ev.eventType];
          const highlight = highlightIds.includes(ev.id);
          return (
            <div
              key={ev.thisHash}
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
              <span className="shrink-0 text-neutral-300">{formatEventTypeForUi(ev.eventType)}</span>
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
