/**
 * Synthetic free/busy — sample data only. Replace with Google Calendar freebusy when OAuth + tokens are stored.
 */

import { hashSeed, mulberry32, pick } from "@/lib/channelSynthetic/rng";
import type { BusyBlock } from "./types";

const TITLES = [
  "Focus block (demo)",
  "Team sync",
  "Deep work",
  "Appointment",
  "Travel buffer",
];

function iso(d: Date): string {
  return d.toISOString();
}

function addDays(base: Date, n: number): Date {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
}

function parseDayStart(s: string, tzFallback: string): Date {
  const t = Date.parse(s);
  if (!Number.isNaN(t)) return new Date(t);
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  void tzFallback;
  return d;
}

export function generateSyntheticFreeBusy(params: {
  userId: string;
  seed?: string;
  from: string;
  to: string;
  timeZone: string;
}): {
  busy: BusyBlock[];
  calendarBusynessScore: number;
  spoken: string;
  screen: string;
} {
  const rand = mulberry32(hashSeed(`cal:${params.seed ?? params.userId}:${params.from}`));
  const from = parseDayStart(params.from, params.timeZone);
  const to = parseDayStart(params.to, params.timeZone);
  if (to.getTime() < from.getTime()) {
    return {
      busy: [],
      calendarBusynessScore: 0,
      spoken: "Invalid date range.",
      screen: "End date must be on or after start date.",
    };
  }

  const busy: BusyBlock[] = [];
  let day = new Date(from);
  const endMs = to.getTime();
  while (day.getTime() <= endMs) {
    if (rand() > 0.25) {
      const startH = 9 + Math.floor(rand() * 6);
      const durH = 1 + Math.floor(rand() * 3);
      const b = new Date(day);
      b.setUTCHours(startH, 0, 0, 0);
      const e = new Date(b);
      e.setUTCHours(startH + durH, 0, 0, 0);
      busy.push({
        start: iso(b),
        end: iso(e),
        kind: "busy_synthetic",
        title: pick(rand, TITLES),
      });
    }
    day = addDays(day, 1);
  }

  const calendarBusynessScore = Math.min(
    1,
    Math.round((busy.length / 14 + rand() * 0.15) * 100) / 100,
  );
  const spoken =
    calendarBusynessScore > 0.55
      ? "You look fairly busy in this window; I will favor shorter evening plans."
      : "You have openings this week; good for a longer hang or dinner plan.";

  const screen = `**Demo calendar** (${params.timeZone}): ${busy.length} busy blocks between \`${params.from}\` and \`${params.to}\`. Busyness score **${calendarBusynessScore.toFixed(2)}** (0=free, 1=packed). Connect Google Calendar when OAuth is configured to replace this with live free/busy.`;

  return { busy, calendarBusynessScore, spoken, screen };
}
