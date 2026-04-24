/**
 * Merges imported contacts with deterministic synthetic people and attaches
 * synthetic free/busy for the next week (demo calendar — not live Google per contact).
 */

import { listContacts, type Contact } from "@/lib/contacts";
import { generateSyntheticFreeBusy } from "@/lib/calendar/syntheticFreeBusy";
import { generateRichPlannerContacts } from "@/lib/recommendations/generateProfiles";
import type { RichPlannerContact } from "@/lib/recommendations/types";

export type RosterMatchQuality = "open" | "mixed" | "tight";

export type ContactCalendarRosterRow = {
  id: string;
  displayName: string;
  neighborhood?: string;
  interestsSummary: string;
  channelSummary: string;
  busynessScore: number;
  busyBlocks: number;
  availabilityLine: string;
  matchQuality: RosterMatchQuality;
};

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function channelsFromImported(c: Contact): string {
  const bits: string[] = [];
  if (c.phone) bits.push("SMS / WhatsApp");
  if (c.email) bits.push("Instagram or email");
  return bits.length ? bits.join(" · ") : "Add phone or email for channel hints";
}

function channelsFromRich(c: RichPlannerContact): string {
  const p: string[] = [];
  if (c.preferredChannels.whatsapp) p.push("WhatsApp");
  if (c.preferredChannels.instagram) p.push("Instagram");
  if (c.preferredChannels.sms) p.push("SMS");
  return p.length ? p.join(" · ") : "—";
}

function qualityFromScore(score: number): RosterMatchQuality {
  if (score < 0.38) return "open";
  if (score < 0.65) return "mixed";
  return "tight";
}

function availabilityLine(busyCount: number, score: number): string {
  if (score < 0.35) {
    return `${busyCount} busy block${busyCount === 1 ? "" : "s"} this week — several openings for spontaneous plans (demo).`;
  }
  if (score < 0.62) {
    return `${busyCount} blocks on the calendar—likely gaps evenings or Sunday (demo).`;
  }
  return `${busyCount} blocks—tighter schedule; shorter hangs or plan further out (demo).`;
}

export function buildContactCalendarRoster(params: {
  ownerUserId: string;
  timeZone: string;
  /** Synthetic roster size before merge/dedupe. */
  syntheticCount?: number;
  /** Max rows returned. */
  maxRows?: number;
}): { from: string; to: string; rows: ContactCalendarRosterRow[] } {
  const from = isoDate(new Date());
  const to = isoDate(new Date(Date.now() + 7 * 86400000));
  const tz = params.timeZone || "America/Los_Angeles";
  const max = params.maxRows ?? 14;
  const out: ContactCalendarRosterRow[] = [];
  const seenNames = new Set<string>();

  const imported = listContacts(params.ownerUserId).slice(0, 8);
  for (const c of imported) {
    const key = c.displayName.toLowerCase().trim();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    const fb = generateSyntheticFreeBusy({
      userId: `imp:${c.id}`,
      seed: c.id,
      from,
      to,
      timeZone: tz,
    });
    out.push({
      id: `imp_${c.id}`,
      displayName: c.displayName,
      interestsSummary: "Imported — add notes in your CRM or ask for preferences.",
      channelSummary: channelsFromImported(c),
      busynessScore: fb.calendarBusynessScore,
      busyBlocks: fb.busy.length,
      availabilityLine: availabilityLine(fb.busy.length, fb.calendarBusynessScore),
      matchQuality: qualityFromScore(fb.calendarBusynessScore),
    });
  }

  const synth = generateRichPlannerContacts(
    params.ownerUserId,
    params.ownerUserId,
    params.syntheticCount ?? 8,
  );
  for (const c of synth) {
    const key = c.displayName.toLowerCase().trim();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    const fb = generateSyntheticFreeBusy({
      userId: c.id,
      seed: c.id,
      from,
      to,
      timeZone: tz,
    });
    out.push({
      id: c.id,
      displayName: c.displayName,
      neighborhood: c.neighborhood,
      interestsSummary: c.activityPreferences.slice(0, 4).join(", "),
      channelSummary: channelsFromRich(c),
      busynessScore: fb.calendarBusynessScore,
      busyBlocks: fb.busy.length,
      availabilityLine: availabilityLine(fb.busy.length, fb.calendarBusynessScore),
      matchQuality: qualityFromScore(fb.calendarBusynessScore),
    });
    if (out.length >= max) break;
  }

  return { from, to, rows: out.slice(0, max) };
}
