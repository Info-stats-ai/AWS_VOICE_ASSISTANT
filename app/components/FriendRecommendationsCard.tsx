"use client";

type Rec = {
  contactId: string;
  displayName: string;
  score: number;
  summaryLine: string;
  availabilityNote: string;
  channelNote: string;
  activityFitNote: string;
};

export type FriendRecommendationView = {
  spoken: string;
  screen: string;
  highlights: string[];
  dataMode: string;
  calendarMode: string;
  recommendations: Rec[];
};

type Props = {
  payload: FriendRecommendationView | null;
  busy?: boolean;
};

function friendlyModeLabel(value: string): string {
  const v = value.toLowerCase();
  if (v === "synthetic") return "preview";
  if (v === "google_live") return "Google live";
  if (v === "google_unavailable") return "Google (link pending)";
  return value;
}

export default function FriendRecommendationsCard({ payload, busy }: Props) {
  if (!payload && !busy) return null;

  return (
    <div className="rounded-2xl border border-violet-500/20 bg-violet-500/[0.04] px-5 py-4">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-violet-300/90">
            Who&apos;s free
          </div>
          <h3 className="text-sm font-semibold text-stone-100">
            Friend availability
          </h3>
        </div>
        {payload && (
          <span className="text-[10px] px-2 py-1 rounded-full border border-stone-700 text-stone-400 shrink-0">
            {friendlyModeLabel(payload.dataMode)} · calendar {friendlyModeLabel(payload.calendarMode)}
          </span>
        )}
      </div>

      {busy && (
        <p className="text-xs text-stone-500">Checking calendars and preferences…</p>
      )}

      {payload && (
        <div className="space-y-4">
          <p className="text-sm text-stone-200 leading-relaxed">{payload.spoken}</p>
          <ul className="space-y-2">
            {payload.recommendations.map((r) => (
              <li
                key={r.contactId}
                className="rounded-xl border border-stone-800/80 bg-stone-950/40 px-3 py-2.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-stone-100">{r.displayName}</span>
                  <span className="text-[10px] text-stone-500 tabular-nums">{r.score.toFixed(2)}</span>
                </div>
                <p className="text-[11px] text-stone-400 mt-1 leading-snug">{r.summaryLine}</p>
                <p className="text-[10px] text-stone-500 mt-1">{r.availabilityNote}</p>
                <p className="text-[10px] text-stone-500">{r.channelNote}</p>
              </li>
            ))}
          </ul>
          <div className="rounded-lg border border-stone-800/60 bg-stone-950/30 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-stone-500 mb-1">On screen</div>
            <p className="text-xs text-stone-300 whitespace-pre-wrap leading-relaxed">{payload.screen}</p>
          </div>
          {payload.highlights.length > 0 && (
            <ul className="text-[11px] text-stone-500 space-y-1 list-disc list-inside">
              {payload.highlights.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          )}
          <p className="text-[10px] text-stone-600 leading-relaxed">
            WhatsApp, Instagram, and SMS fields are illustrative previews unless you imported approved contacts.
            Calendar uses illustrative free/busy until Google OAuth tokens are stored for your account.
          </p>
        </div>
      )}
    </div>
  );
}
