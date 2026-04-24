import { hashSeed, mulberry32, pick } from "@/lib/channelSynthetic/rng";
import type {
  ChannelId,
  SyntheticMessageTurn,
  SyntheticOutreachEvent,
  UnifiedSyntheticPerson,
} from "./types";

const NAMES = ["Maya Lin", "Theo Park", "Rin Sato", "Omar Haddad", "Cleo Vance"];

function rankChannels(rand: () => number): ChannelId[] {
  const base: ChannelId[] = ["instagram", "whatsapp", "sms"];
  return [...base].sort(() => rand() - 0.5);
}

export function generateSyntheticSocialRoster(
  seed: string,
  count = 5,
): UnifiedSyntheticPerson[] {
  const rand = mulberry32(hashSeed(`social:${seed}`));
  const n = Math.min(Math.max(count, 1), NAMES.length);
  const out: UnifiedSyntheticPerson[] = [];
  const used = new Set<number>();
  for (let i = 0; i < n; i++) {
    let idx = Math.floor(rand() * NAMES.length);
    while (used.has(idx)) idx = (idx + 1) % NAMES.length;
    used.add(idx);
    const name = NAMES[idx]!;
    const slug = name.toLowerCase().replace(/\s+/g, "");

    const messageHistory: SyntheticMessageTurn[] = [
      {
        id: `m_${hashSeed(seed)}_${i}_0`,
        channel: "whatsapp",
        direction: "inbound",
        bodySummary: "Asked about Saturday hike (demo)",
        sentAtLabel: "Yesterday evening",
      },
      {
        id: `m_${hashSeed(seed)}_${i}_1`,
        channel: "instagram",
        direction: "outbound",
        bodySummary: "Shared brunch spot idea (demo)",
        sentAtLabel: "This week",
      },
    ];

    const outreachEvents: SyntheticOutreachEvent[] = [
      {
        id: `o_${hashSeed(seed)}_${i}_0`,
        channel: "sms",
        status: pick(rand, ["delivered", "seen", "queued"] as const),
        mock: true,
        previewBody: "Hey — still up for something low-key Sunday? (demo preview)",
        createdAtLabel: "Recent (demo)",
      },
    ];

    out.push({
      id: `soc_${hashSeed(seed)}_${i}_${idx}`,
      channelRank: rankChannels(rand),
      instagram: {
        channel: "instagram",
        handle: `@${slug.slice(0, 8)}`,
        displayName: name,
        dmAvailable: rand() > 0.2,
        recentInteractionCount: 1 + Math.floor(rand() * 8),
        averageReplyDelayLabel: pick(rand, ["~20m", "~2h", "same day", "next day"]),
        tonePreference: pick(rand, ["warm", "dry", "playful"] as const),
        mutualActivityInterests: pick(rand, [
          ["coffee", "galleries"],
          ["hiking", "food halls"],
          ["live music", "parks"],
        ]),
        lastDmSummary: "Thread about weekend plans (demo)",
        socialEnergyScore: Math.round((0.35 + rand() * 0.6) * 100) / 100,
      },
      whatsapp: {
        channel: "whatsapp",
        waAccountLabel: `wa:${slug}`,
        displayName: name,
        reachability: rand() > 0.15,
        lastConversationSummary: "Casual check-in about schedules (demo)",
        averageReplyDelayLabel: pick(rand, ["minutes", "hours", "next morning"]),
        preferredInviteStyle: pick(rand, [
          "voice_note_first",
          "short_text",
          "group_poll",
        ] as const),
        seenRateScore: Math.round((0.4 + rand() * 0.55) * 100) / 100,
        deliveryReliabilityScore: Math.round((0.5 + rand() * 0.45) * 100) / 100,
        casualVsFormal: pick(rand, ["casual", "neutral", "formal"] as const),
      },
      sms: {
        channel: "sms",
        displayName: name,
        phonePlaceholder: "+1 *** *** **" + String(Math.floor(rand() * 90 + 10)),
        carrierAgnosticLabel: "MVNO (demo)",
        smsReachable: rand() > 0.25,
        shortMessagePreferred: rand() > 0.4,
        optInSynthetic: true,
        responseTendency: pick(rand, ["fast", "normal", "slow"] as const),
        urgencyTolerance: pick(rand, ["low", "medium", "high"] as const),
      },
      weekendHabits: pick(rand, [
        "Slow Saturday mornings, social afternoons",
        "Sports early, free after 3",
        "Night owl, late meetups ok",
      ]),
      neighborhoodAffinity: pick(rand, ["Mission-adjacent", "East side", "Waterfront", "University ring"]),
      workScheduleRoughness: pick(rand, ["9-5", "shift", "flex", "student_hours"] as const),
      inviteAcceptanceLikelihood: Math.round((0.3 + rand() * 0.65) * 100) / 100,
      availabilityPatternSummary: "Weeknights sparse · Weekend pockets (demo)",
      venuePreferences: pick(rand, [
        ["wine bar", "jazz"],
        ["trails", "cafes"],
        ["markets", "cinema"],
      ]),
      budgetTendency: pick(rand, ["low", "mid", "flexible"] as const),
      socialComfort: pick(rand, ["introvert", "ambivert", "extrovert"] as const),
      messageHistory,
      outreachEvents,
      provenance: "synthetic",
    });
  }
  return out;
}
