"use client";

import type { Plan } from "@/lib/planner";
import type { LocalPlace } from "@/lib/types";
import PlaceResults from "./PlaceResults";

type Props = {
  plan: Plan | null;
  places: Record<string, LocalPlace[]>;
  busy: boolean;
  spokenSummary: string | null;
  voiceSpeaking: boolean;
};

const CATEGORY_ICON: Record<string, string> = {
  food: "🍽",
  drink: "☕",
  outdoors: "🌿",
  shopping: "🛍",
  entertainment: "🎭",
  culture: "📚",
  wellness: "🧘",
  social: "👥",
  other: "✦",
};

export default function PlanView({
  plan,
  places,
  busy,
  spokenSummary,
  voiceSpeaking,
}: Props) {
  if (busy && !plan) {
    return (
      <div className="flex items-center gap-4 py-16 justify-center">
        <div className="size-6 rounded-full border-2 border-neutral-700 border-t-indigo-400 animate-spin" />
        <div>
          <div className="text-sm font-medium text-neutral-200">
            Generating your plan…
          </div>
          <div className="text-xs text-neutral-500 mt-1">
            Thinking up activities, finding places nearby
          </div>
        </div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="py-16 text-center max-w-md mx-auto">
        <div className="text-lg text-neutral-300 font-medium mb-2">
          Weekend Planner
        </div>
        <p className="text-sm text-neutral-500">
          Describe your situation by voice or text to get a plan.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 py-2">
      {/* Plan header */}
      <div>
        <div className="flex items-center gap-3 mb-1">
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-100">
            {plan.title}
          </h1>
          <span className="text-[11px] px-2.5 py-1 rounded-full border border-neutral-700 bg-neutral-800/60 text-neutral-300">
            {plan.mode === "solo"
              ? "Solo"
              : `Group · ${plan.participantCount ?? 2} people`}
          </span>
        </div>
        <p className="text-sm text-neutral-400">{plan.description}</p>
      </div>

      {/* Activities */}
      <div className="flex flex-col gap-3">
        {plan.activities.map((activity, idx) => (
          <div
            key={activity.id}
            className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-4"
          >
            <div className="flex items-start gap-3">
              <span className="text-lg mt-0.5">
                {CATEGORY_ICON[activity.category] ?? "✦"}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] text-neutral-500 font-mono">
                    {idx + 1}
                  </span>
                  <h3 className="text-sm font-medium text-neutral-100">
                    {activity.title}
                  </h3>
                </div>
                <p className="text-xs text-neutral-400 mb-2">
                  {activity.description}
                </p>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] px-2 py-0.5 rounded-full border border-neutral-700 bg-neutral-800/50 text-neutral-400">
                    {activity.category}
                  </span>
                  <span className="text-[10px] text-neutral-500">
                    {activity.durationMinutes} min
                  </span>
                </div>

                {/* Inline place results */}
                {places[activity.id] && places[activity.id].length > 0 && (
                  <div className="mt-3">
                    <PlaceResults places={places[activity.id]} compact />
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Spoken summary */}
      {spokenSummary && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4 flex items-start gap-3">
          <span className="text-neutral-500 mt-0.5">
            {voiceSpeaking ? "🔊" : "🔈"}
          </span>
          <div className="flex-1">
            <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1">
              {voiceSpeaking ? "Speaking…" : "Spoken summary"}
            </div>
            <p className="text-sm text-neutral-300">{spokenSummary}</p>
          </div>
        </div>
      )}
    </div>
  );
}
