/**
 * Seeded, type-safe synthetic contacts for demos. No private data, no live APIs.
 */

import { nanoid } from "nanoid";
import type { OutreachChannel, SyntheticContact } from "@/lib/outreach/types";

const NAMES = [
  "Alex Rivera",
  "Jordan Kim",
  "Sam Okonkwo",
  "Riley Chen",
  "Morgan Patel",
  "Casey Nguyen",
  "Jamie Brooks",
  "Taylor Singh",
];

const RELS = ["close friend", "coworker", "running club", "cousin", "neighbor", "college friend"];
const LOC = ["Mission", "SoMa", "Brooklyn", "Austin east side", "Capitol Hill", "Shoreditch"];
const INTERESTS = [
  ["coffee", "bookstores", "live music"],
  ["hiking", "brunch", "photography"],
  ["climbing", "breweries", "board games"],
  ["yoga", "farmers markets", "indie film"],
];
const WINDOWS = [
  "Sat 10–14",
  "Sun after 3",
  "Fri evening",
  "Sat flexible",
];
const WEEKEND = [
  "Low-key mornings, social afternoons",
  "Big group dinners",
  "Outdoor-first",
  "Culture + food crawl",
];

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rand: () => number, arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)]!;
}

function channelMask(rand: () => number): Record<OutreachChannel, boolean> {
  const c: Record<OutreachChannel, boolean> = {
    whatsapp: rand() > 0.2,
    instagram: rand() > 0.35,
    sms: rand() > 0.5,
  };
  if (!c.whatsapp && !c.instagram && !c.sms) c.whatsapp = true;
  return c;
}

/** Deterministic roster for repeatable demos (same seed → same people). */
export function generateSyntheticContacts(seed: string, count = 6): SyntheticContact[] {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  const rand = mulberry32(Math.abs(h) || 1);
  const n = Math.min(Math.max(count, 1), NAMES.length);
  const out: SyntheticContact[] = [];
  const used = new Set<number>();
  for (let i = 0; i < n; i++) {
    let idx = Math.floor(rand() * NAMES.length);
    while (used.has(idx)) idx = (idx + 1) % NAMES.length;
    used.add(idx);
    out.push({
      id: `syn_${nanoid(8)}`,
      displayName: NAMES[idx]!,
      relationship: pick(rand, RELS),
      channels: channelMask(rand),
      locationRough: pick(rand, LOC),
      interests: pick(rand, INTERESTS),
      availabilityWindows: [pick(rand, WINDOWS)],
      conversationRecency: pick(rand, [
        "today",
        "this_week",
        "this_month",
        "older",
      ] as const),
      responsiveness: Math.round((0.45 + rand() * 0.5) * 100) / 100,
      inviteLikelihood: Math.round((0.35 + rand() * 0.55) * 100) / 100,
      budgetTendency: pick(rand, ["low", "mid", "flexible"] as const),
      socialComfort: pick(rand, ["introvert", "ambivert", "extrovert"] as const),
      weekendPreference: pick(rand, WEEKEND),
      provenance: "synthetic",
    });
  }
  return out;
}
