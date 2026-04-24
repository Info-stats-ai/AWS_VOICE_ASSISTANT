"use client";

import type { LocalPlace } from "@/lib/types";

export type LocalGuideData = {
  query: string;
  original: string;
  places: LocalPlace[];
  backend: "nominatim" | "mock";
  spokenSummary: string;
  language: string;
};

type Props = {
  result: LocalGuideData | null;
  busy: boolean;
  onNewSearch: () => void;
};

function badge(
  b: "nominatim" | "mock",
) {
  return b === "nominatim"
    ? "text-emerald-300 border-emerald-500/40 bg-emerald-500/10"
    : "text-amber-300 border-amber-500/30 bg-amber-500/5";
}

export default function LocalGuideView({ result, busy, onNewSearch }: Props) {
  if (busy) {
    return (
      <div className="flex items-center gap-4 py-12 justify-center text-neutral-400">
        <div className="size-7 rounded-full border-2 border-neutral-700 border-t-cyan-400 animate-spin" />
        <div>
          <div className="text-sm font-medium text-neutral-200">
            Finding nearby places
          </div>
          <div className="text-xs text-neutral-500 mt-1">
            OpenStreetMap Nominatim · WunderGraph router → <code className="text-cyan-400">/api/supergraph</code>
          </div>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="py-10 text-center text-neutral-500 max-w-md mx-auto">
        <div className="text-lg text-neutral-300 font-medium mb-2">
          Local & retail guide
        </div>
        <p className="text-sm">
          Ask for{" "}
          <span className="text-cyan-300">cafes</span>,{" "}
          <span className="text-cyan-300">supermarkets</span>,{" "}
          <span className="text-cyan-300">fuel stations</span>,{" "}
          <span className="text-cyan-300">gyms</span>, or any store — in any
          language. Try{" "}
          <span className="text-fuchsia-300">“cafe near me”</span> (browser
          will ask for location) or{" "}
          <span className="text-fuchsia-300">“grocery in Seattle”</span>.
        </p>
        <button
          type="button"
          onClick={onNewSearch}
          className="mt-4 text-xs text-cyan-400 hover:underline"
        >
          Use voice button →
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 py-1">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-cyan-500">
            WunderGraph · local subgraph (OSM)
          </div>
          <h2 className="text-xl font-semibold">
            {result.original}
          </h2>
          <div className="text-xs text-neutral-500 mt-1">
            Nominatim query: <span className="text-neutral-300 font-mono">{result.query}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`text-[10px] px-2.5 py-1 rounded-full border ${badge(result.backend)}`}
          >
            {result.backend === "nominatim" ? "Live OSM" : "Demo / offline"}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4">
        <div className="text-[11px] uppercase text-cyan-300 mb-1">Voice</div>
        <p className="text-sm text-neutral-200">{result.spokenSummary}</p>
      </div>

      <ul className="space-y-2">
        {result.places.map((p) => (
          <li
            key={p.id}
            className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-3 flex items-start justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="font-medium text-sm text-neutral-100">
                {p.name}
              </div>
              <div className="text-[11px] text-cyan-500/90 mt-0.5">
                {p.category}
              </div>
              <div className="text-xs text-neutral-500 mt-1 line-clamp-2">
                {p.address}
              </div>
            </div>
            <a
              href={p.mapUrl}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 text-[11px] text-cyan-300 hover:text-white border border-cyan-500/30 rounded-md px-2.5 py-1"
            >
              Map
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
