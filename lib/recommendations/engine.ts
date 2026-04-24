import { listContacts } from "@/lib/contacts";
import { generateSyntheticFreeBusy } from "@/lib/calendar/syntheticFreeBusy";
import type { RichPlannerContact } from "./types";
import { generateRichPlannerContacts } from "./generateProfiles";
import { parseHangoutIntent } from "./intent";
import { refineFriendRecommendationCopy } from "./bedrockDual";
import type {
  FriendRecommendationPayload,
  ParsedHangoutIntent,
  RankedFriend,
} from "./types";

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function rangeForIntent(intent: ParsedHangoutIntent, timeZone: string): { from: string; to: string } {
  const now = new Date();
  const from = isoDate(now);
  const end = new Date(now);
  if (intent.wantsNow) {
    end.setUTCDate(end.getUTCDate() + 1);
  } else if (intent.wantsEvening) {
    end.setUTCDate(end.getUTCDate() + 2);
  } else {
    end.setUTCDate(end.getUTCDate() + 7);
  }
  void timeZone;
  return { from, to: isoDate(end) };
}

function interestFit(contact: RichPlannerContact, activities: string[]): number {
  if (activities.includes("hangout")) return 0.35;
  let hits = 0;
  for (const a of activities) {
    if (contact.activityPreferences.some((p) => p.toLowerCase().includes(a))) hits++;
  }
  return Math.min(1, hits * 0.28 + 0.12);
}

function channelFit(
  contact: RichPlannerContact,
  hints: ParsedHangoutIntent["channelHints"],
): number {
  if (hints.length === 0) return 0.15;
  let s = 0;
  for (const h of hints) {
    if (contact.preferredChannels[h]) s += 0.2;
  }
  return Math.min(0.45, s);
}

function rankContacts(
  contacts: RichPlannerContact[],
  intent: ParsedHangoutIntent,
  from: string,
  to: string,
  timeZone: string,
): RankedFriend[] {
  const ranked: RankedFriend[] = [];
  for (const c of contacts) {
    const fb = generateSyntheticFreeBusy({
      userId: c.id,
      seed: c.id,
      from,
      to,
      timeZone,
    });
    const busyScore = fb.calendarBusynessScore;
    const freeSignal = 1 - busyScore * 0.85;
    const act = interestFit(c, intent.activities);
    const ch = channelFit(c, intent.channelHints);
    const social =
      c.socialComfort === "extrovert" ? 0.08 : c.socialComfort === "ambivert" ? 0.05 : 0.02;
    const score =
      freeSignal * 0.38 +
      act * 0.28 +
      c.inviteAcceptanceLikelihood * 0.12 +
      (c.instagram.dmReachable ? 0.04 : 0) +
      (c.whatsapp.reachability === "high" ? 0.06 : c.whatsapp.reachability === "medium" ? 0.03 : 0) +
      (c.sms.smsReachable ? 0.03 : 0) +
      ch +
      social;

    const availabilityNote =
      busyScore > 0.62
        ? "Calendar looks busy in this window (demo free/busy)."
        : busyScore > 0.38
          ? "Some openings; tighter for spontaneous plans (demo)."
          : "Several openings; good for last-minute invites (demo).";

    const topActs = c.activityPreferences.slice(0, 2).join(", ");
    const activityFitNote =
      act > 0.45
        ? `Strong fit for ${intent.activities.join(", ")} — likes ${topActs}.`
        : `Okay fit — tends toward ${topActs}.`;

    const chPref = (["whatsapp", "instagram", "sms"] as const)
      .filter((k) => c.preferredChannels[k])
      .join(" · ");
    const channelNote = chPref
      ? `Reachable on ${chPref} (demo channel prefs).`
      : "Channel prefs neutral (demo).";

    ranked.push({
      contact: c,
      score,
      availabilityNote,
      activityFitNote,
      channelNote,
      busyScore,
    });
  }
  ranked.sort((a, b) => b.score - a.score);
  return ranked;
}

function importedToRich(userId: string): RichPlannerContact[] {
  const rows = listContacts(userId);
  return rows.map((r, i) => ({
    id: r.id,
    displayName: r.displayName,
    relationshipLabel: "imported contact",
    neighborhood: "unknown",
    activityPreferences: ["open to suggestions"],
    socialComfort: "ambivert",
    budgetTendency: "mid",
    availabilityPattern: "Imported — fill preferences after consent.",
    inviteAcceptanceLikelihood: 0.55,
    preferredChannels: {
      whatsapp: Boolean(r.phone),
      instagram: Boolean(r.email),
      sms: Boolean(r.phone),
    },
    responseBehavior: "Imported row — responsiveness unknown until you add notes.",
    instagram: {
      handle: `@imported_${i}`,
      displayName: r.displayName,
      dmReachable: Boolean(r.email),
      recentInteractionCount: 0,
      averageReplyDelayMinutes: 60,
      tonePreference: "minimal",
      lastDmSummary: "No DM history stored (imported).",
      socialEnergyScore: 0.5,
    },
    whatsapp: {
      phoneLinkedAccountId: r.phone ? `wa:${r.phone}` : "wa:unknown",
      reachability: r.phone ? "medium" : "low",
      lastChatSummary: "No WhatsApp history stored (imported).",
      averageReplyDelayMinutes: 45,
      seenRateScore: 0.5,
      preferredInviteStyle: "short_text",
      deliveryReliabilityScore: 0.5,
      casualVsFormal: "mixed",
    },
    sms: {
      phoneE164: r.phone ?? "+00000000000",
      smsReachable: Boolean(r.phone),
      shortMessagePreferred: true,
      optInStatus: "unknown",
      responseTendency: "normal",
      urgencyTolerance: "medium",
    },
    recentMessages: [],
    deliveryEvents: [],
    provenance: "imported",
  }));
}

export async function runFriendRecommendations(params: {
  ownerUserId: string;
  transcript: string;
  timeZone: string;
  languageCode: string;
  blendImported: boolean;
  contactCount?: number;
}): Promise<FriendRecommendationPayload> {
  const intent = parseHangoutIntent(params.transcript);
  const { from, to } = rangeForIntent(intent, params.timeZone);

  const synthetic = generateRichPlannerContacts(
    params.ownerUserId,
    params.ownerUserId,
    params.contactCount ?? 6,
  );
  const imported = params.blendImported ? importedToRich(params.ownerUserId) : [];
  const merged = [...imported, ...synthetic];

  const ranked = rankContacts(merged, intent, from, to, params.timeZone).slice(0, 5);

  const lines = ranked.map((r, idx) => {
    const ch =
      r.contact.whatsapp.reachability === "high"
        ? "Usually responsive on WhatsApp (demo)."
        : r.contact.instagram.dmReachable
          ? "Often reachable on Instagram DMs (demo)."
          : r.contact.sms.smsReachable
            ? "SMS tends to work for short pings (demo)."
            : "Channel mix is mixed (demo).";
    return `${idx + 1}. **${r.contact.displayName}** — ${r.activityFitNote} ${r.availabilityNote} ${ch}`;
  });

  const baseScreen =
    `### Who’s around\n\n` +
    lines.join("\n\n") +
    `\n\n_WhatsApp, Instagram, and SMS signals above are **demo previews** unless you imported contacts with real follow-up._`;

  const top = ranked[0];
  const baseSpoken = top
    ? `${top.contact.displayName} is the best match right now based on demo calendar + prefs. I ranked a few options on screen.`
    : "I could not find contacts to rank yet. Add friends in the planner to get suggestions.";

  const highlights = ranked.slice(0, 3).map((r) => {
    const pref = r.contact.activityPreferences[0] ?? "hangouts";
    return `${r.contact.displayName}: score ${r.score.toFixed(2)} · ${pref} · ${r.availabilityNote}`;
  });

  const refined = await refineFriendRecommendationCopy({
    baseSpoken,
    baseScreen,
    highlights,
    languageCode: params.languageCode,
  });

  const oauthReady = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim() &&
      process.env.GOOGLE_REDIRECT_URI?.trim(),
  );
  const calendarMode = oauthReady ? "google_unavailable" : "synthetic";

  return {
    ok: true,
    spoken: refined.spoken,
    screen: refined.screen,
    highlights,
    actions: [
      { id: "open_outreach", label: "Draft outreach (demo)", kind: "none" },
      { id: "calendar_link", label: "Calendar status", kind: "none" },
    ],
    dataMode: imported.length ? "imported" : "synthetic",
    metadata: {
      calendarMode,
      timeZone: params.timeZone,
      intent,
    },
    recommendations: ranked.map((r) => ({
      contactId: r.contact.id,
      displayName: r.contact.displayName,
      score: Math.round(r.score * 1000) / 1000,
      summaryLine: `${r.contact.displayName} — ${r.activityFitNote}`,
      availabilityNote: r.availabilityNote,
      channelNote: r.channelNote,
      activityFitNote: r.activityFitNote,
    })),
  };
}
