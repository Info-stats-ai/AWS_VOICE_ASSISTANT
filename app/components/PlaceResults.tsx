"use client";

import type { LocalPlace } from "@/lib/types";

type Props = {
  places: LocalPlace[];
  compact?: boolean;
};

export default function PlaceResults({ places, compact }: Props) {
  if (places.length === 0) return null;

  return (
    <ul className={compact ? "space-y-1.5" : "space-y-2"}>
      {places.map((p) => (
        <li
          key={p.id}
          className={`rounded-lg border border-neutral-800 bg-neutral-900/60 flex items-start justify-between gap-3 ${
            compact ? "p-2.5" : "p-3"
          }`}
        >
          <div className="min-w-0">
            <div className={`font-medium text-neutral-100 ${compact ? "text-xs" : "text-sm"}`}>
              {p.name}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[10px] px-1.5 py-0.5 rounded border border-neutral-700 bg-neutral-800/50 text-neutral-400">
                {p.category}
              </span>
              <span className={`text-neutral-500 truncate ${compact ? "text-[10px]" : "text-xs"}`}>
                {p.address}
              </span>
            </div>
          </div>
          <a
            href={p.mapUrl}
            target="_blank"
            rel="noreferrer"
            className={`shrink-0 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-md transition-colors ${
              compact ? "text-[10px] px-2 py-0.5" : "text-[11px] px-2.5 py-1"
            }`}
            title="Open in map"
          >
            Map ↗
          </a>
        </li>
      ))}
    </ul>
  );
}
