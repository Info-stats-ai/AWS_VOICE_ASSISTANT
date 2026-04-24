"use client";

import { useCallback, useState } from "react";
import type { Plan } from "@/lib/planner";

type ChannelPreview = {
  channel: string;
  body: string;
  disclaimer: string;
};

type Props = {
  userId: string;
  plan: Plan | null;
  onSpeak: (text: string) => void;
};

export default function OutreachPanel({ userId, plan, onSpeak }: Props) {
  const [busy, setBusy] = useState(false);
  const [previews, setPreviews] = useState<ChannelPreview[]>([]);
  const [spoken, setSpoken] = useState<string | null>(null);
  const [screen, setScreen] = useState<string | null>(null);
  const [importText, setImportText] = useState("");
  const [importResult, setImportResult] = useState<string | null>(null);

  const runPreview = useCallback(async () => {
    setBusy(true);
    setPreviews([]);
    setSpoken(null);
    setScreen(null);
    try {
      const res = await fetch("/api/outreach/preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          userId,
          planTitle: plan?.title ?? "Weekend plan",
          planDescription: plan?.description,
          useRealContacts: false,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setPreviews(data.channelPreviews ?? []);
        setSpoken(data.spoken ?? null);
        setScreen(data.screen ?? null);
        if (data.spoken) onSpeak(data.spoken);
      }
    } finally {
      setBusy(false);
    }
  }, [userId, plan, onSpeak]);

  const simulate = useCallback(
    async (ch: string, label: string) => {
      setBusy(true);
      try {
        const res = await fetch("/api/outreach/simulate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            userId,
            channel: ch,
            recipientLabel: label,
          }),
        });
        const data = await res.json();
        if (data.ok && data.spoken) onSpeak(data.spoken);
      } finally {
        setBusy(false);
      }
    },
    [userId, onSpeak],
  );

  const runImportPreview = useCallback(async () => {
    if (!importText.trim()) return;
    setBusy(true);
    setImportResult(null);
    try {
      const res = await fetch("/api/import/preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          userId,
          format: "csv",
          payload: importText,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setImportResult(
          `${data.summary?.validRows ?? 0} valid, ${data.summary?.duplicates ?? 0} dupes of ${data.summary?.total ?? 0} rows (dry run).`,
        );
        if (data.spoken) onSpeak(data.spoken);
      } else {
        setImportResult(data.error ?? "Preview failed");
      }
    } finally {
      setBusy(false);
    }
  }, [userId, importText, onSpeak]);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-xs font-medium uppercase tracking-wider text-stone-500 mb-2">
          Outreach (simulated)
        </h3>
        <p className="text-[11px] text-stone-500 leading-relaxed mb-3">
          WhatsApp, Instagram, and SMS use <strong>simulated previews only</strong> — templates plus optional
          Bedrock polish for voice. No live provider credentials are used.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void runPreview()}
          className="w-full px-3 py-2 rounded-lg text-xs font-medium bg-stone-800/80 border border-stone-700 text-stone-200 hover:bg-stone-800 disabled:opacity-40 transition-colors"
        >
          {busy ? "Working…" : "Generate previews"}
        </button>
      </div>

      {spoken && (
        <p className="text-xs text-stone-400 border-l border-amber-500/40 pl-2 leading-relaxed">
          {spoken}
        </p>
      )}

      {screen && (
        <div className="rounded-lg border border-stone-800/80 bg-stone-950/40 p-3 max-h-40 overflow-y-auto">
          <pre className="text-[10px] text-stone-400 whitespace-pre-wrap font-mono leading-relaxed">
            {screen}
          </pre>
        </div>
      )}

      {previews.length > 0 && (
        <ul className="space-y-2">
          {previews.map((p, i) => (
            <li
              key={`${p.channel}-${i}`}
              className="rounded-lg border border-stone-800/60 p-2.5 bg-stone-900/30"
            >
              <div className="text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                {p.channel}
              </div>
              <p className="text-xs text-stone-200 leading-snug">{p.body}</p>
              <p className="text-[10px] text-stone-500 mt-1">{p.disclaimer}</p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void simulate(p.channel, "Sample friend")}
                className="mt-2 text-[10px] text-amber-200/90 hover:text-amber-100 disabled:opacity-40"
              >
                Simulate send (simulated)
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="pt-2 border-t border-stone-800/60">
        <h4 className="text-[10px] font-medium uppercase tracking-wider text-stone-500 mb-1">
          Import dry run (CSV)
        </h4>
        <textarea
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          rows={3}
          placeholder={'displayName,email,phone\nAlex,alex@example.com,+14155550100'}
          className="w-full text-[11px] bg-stone-950/50 border border-stone-800 rounded-lg p-2 text-stone-300 placeholder:text-stone-600 outline-none focus:border-stone-600"
        />
        <button
          type="button"
          disabled={busy || !importText.trim()}
          onClick={() => void runImportPreview()}
          className="mt-2 w-full px-3 py-1.5 rounded-lg text-[11px] font-medium border border-stone-700 text-stone-300 hover:bg-stone-900/50 disabled:opacity-40"
        >
          Preview import
        </button>
        {importResult && (
          <p className="text-[11px] text-stone-400 mt-2">{importResult}</p>
        )}
      </div>
    </div>
  );
}
