"use client";

import { useCallback, useEffect, useState } from "react";

type AvailWindow = {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

type Props = {
  userId: string;
};

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function AvailabilityPanel({ userId }: Props) {
  const [optedIn, setOptedIn] = useState(false);
  const [windows, setWindows] = useState<AvailWindow[]>([]);
  const [loading, setLoading] = useState(true);

  // New window form
  const [newDay, setNewDay] = useState(6); // Saturday
  const [newStart, setNewStart] = useState("10:00");
  const [newEnd, setNewEnd] = useState("18:00");

  const fetchAvailability = useCallback(async () => {
    try {
      const res = await fetch(`/api/availability?userId=${userId}`);
      const data = await res.json();
      if (data.ok && data.settings) {
        setOptedIn(data.settings.optedIn);
        setWindows(data.settings.windows ?? []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchAvailability();
  }, [fetchAvailability]);

  async function toggleOptIn() {
    const next = !optedIn;
    try {
      await fetch("/api/availability", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, optedIn: next }),
      });
      if (!next) setWindows([]);
      setOptedIn(next);
    } catch {
      // ignore
    }
  }

  async function addWindow() {
    if (!optedIn) return;
    const updated = [
      ...windows.map((w) => ({
        dayOfWeek: w.dayOfWeek,
        startTime: w.startTime,
        endTime: w.endTime,
      })),
      { dayOfWeek: newDay, startTime: newStart, endTime: newEnd },
    ];
    try {
      const res = await fetch("/api/availability", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, optedIn: true, windows: updated }),
      });
      const data = await res.json();
      if (data.ok && data.settings) {
        setWindows(data.settings.windows ?? []);
      }
    } catch {
      // ignore
    }
  }

  async function removeWindow(idx: number) {
    const updated = windows
      .filter((_, i) => i !== idx)
      .map((w) => ({
        dayOfWeek: w.dayOfWeek,
        startTime: w.startTime,
        endTime: w.endTime,
      }));
    try {
      const res = await fetch("/api/availability", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, optedIn: true, windows: updated }),
      });
      const data = await res.json();
      if (data.ok && data.settings) {
        setWindows(data.settings.windows ?? []);
      }
    } catch {
      // ignore
    }
  }

  if (loading) {
    return <div className="text-xs text-neutral-500 py-4 text-center">Loading…</div>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-neutral-300">Availability</h2>
        <button
          onClick={toggleOptIn}
          className={`text-[10px] px-2.5 py-1 rounded-full border transition-colors ${
            optedIn
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-neutral-800/50 border-neutral-700 text-neutral-500"
          }`}
        >
          {optedIn ? "Opted in" : "Opted out"}
        </button>
      </div>

      {!optedIn ? (
        <div className="text-xs text-neutral-500 py-2">
          Opt in to share your free time with friends.
        </div>
      ) : (
        <>
          {windows.length > 0 && (
            <ul className="flex flex-col gap-1">
              {windows.map((w, i) => (
                <li
                  key={w.id ?? i}
                  className="rounded-lg border border-neutral-800 bg-neutral-900/50 px-3 py-2 flex items-center justify-between text-xs"
                >
                  <span className="text-neutral-200">
                    {DAYS[w.dayOfWeek]} {w.startTime}–{w.endTime}
                  </span>
                  <button
                    onClick={() => removeWindow(i)}
                    className="text-[10px] text-neutral-500 hover:text-rose-400 transition-colors"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center gap-2 pt-1">
            <select
              value={newDay}
              onChange={(e) => setNewDay(Number(e.target.value))}
              className="bg-neutral-900 border border-neutral-800 rounded-lg px-2 py-1 text-xs text-neutral-100 outline-none"
            >
              {DAYS.map((d, i) => (
                <option key={i} value={i}>{d}</option>
              ))}
            </select>
            <input
              type="time"
              value={newStart}
              onChange={(e) => setNewStart(e.target.value)}
              className="bg-neutral-900 border border-neutral-800 rounded-lg px-2 py-1 text-xs text-neutral-100 outline-none"
            />
            <span className="text-neutral-500 text-xs">–</span>
            <input
              type="time"
              value={newEnd}
              onChange={(e) => setNewEnd(e.target.value)}
              className="bg-neutral-900 border border-neutral-800 rounded-lg px-2 py-1 text-xs text-neutral-100 outline-none"
            />
            <button
              onClick={addWindow}
              className="text-xs text-indigo-300 hover:text-indigo-200 transition-colors"
            >
              + Add
            </button>
          </div>
        </>
      )}
    </div>
  );
}
