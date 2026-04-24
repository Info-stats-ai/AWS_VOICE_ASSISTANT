import { nanoid } from "nanoid";
import { hashSeed, mulberry32, pick } from "@/lib/channelSynthetic/rng";
import type {
  DeliveryEventState,
  InstagramSyntheticSlice,
  OutreachChannel,
  RichPlannerContact,
  SmsSyntheticSlice,
  SyntheticDeliveryEvent,
  SyntheticMessageStub,
  WhatsappSyntheticSlice,
} from "./types";

const NAMES = [
  "Michael Okonkwo",
  "Sarah Chen",
  "David Patel",
  "Emma Müller",
  "James Rivera",
  "Priya Nair",
  "Alex Park",
  "Jordan Blake",
];

const RELS = ["close friend", "coworker", "climbing partner", "cousin", "neighbor", "book club"];
const HOODS = ["Mission", "SoMa", "Capitol Hill", "Williamsburg", "Silver Lake", "Fitzroy"];
const ACTIVITY_POOLS = [
  ["coffee", "bookstores", "short walks"],
  ["dinner", "wine bars", "live music"],
  ["hiking", "brunch", "photography"],
  ["climbing", "breweries", "board games"],
  ["yoga", "farmers markets", "indie film"],
];

const RESPONSE_BEHAVIORS = [
  "Replies fast on weekends, slower mid-week.",
  "Prefers short planning threads; long essays get ignored.",
  "Often accepts same-day coffee if the window is clear.",
  "Likes a firm time + place; vague invites stall.",
];

function channelPrefs(rand: () => number): Record<OutreachChannel, boolean> {
  const p: Record<OutreachChannel, boolean> = {
    whatsapp: rand() > 0.15,
    instagram: rand() > 0.35,
    sms: rand() > 0.45,
  };
  if (!p.whatsapp && !p.instagram && !p.sms) p.whatsapp = true;
  return p;
}

function igSlice(rand: () => number, displayName: string): InstagramSyntheticSlice {
  const handle = `${displayName.split(/\s+/)[0]!.toLowerCase()}_${Math.floor(rand() * 900 + 100)}`;
  return {
    handle: `@${handle}`,
    displayName,
    dmReachable: rand() > 0.2,
    recentInteractionCount: Math.floor(rand() * 24),
    averageReplyDelayMinutes: Math.floor(5 + rand() * 180),
    tonePreference: pick(rand, ["warm", "dry", "playful", "minimal"] as const),
    lastDmSummary:
      rand() > 0.5
        ? "Swapped memes about a new cafe pop-up (demo)."
        : "Asked about weekend plans; no pressure thread (demo).",
    socialEnergyScore: Math.round((0.35 + rand() * 0.6) * 100) / 100,
  };
}

function waSlice(rand: () => number): WhatsappSyntheticSlice {
  return {
    phoneLinkedAccountId: `wa:${nanoid(8)}`,
    reachability: pick(rand, ["high", "medium", "low"] as const),
    lastChatSummary:
      rand() > 0.45
        ? "Group thread: agreed on Sunday brunch window (demo)."
        : "1:1: sent voice note about traffic delay (demo).",
    averageReplyDelayMinutes: Math.floor(3 + rand() * 120),
    seenRateScore: Math.round((0.4 + rand() * 0.55) * 100) / 100,
    preferredInviteStyle: pick(rand, ["voice_note_first", "short_text", "plan_block"] as const),
    deliveryReliabilityScore: Math.round((0.5 + rand() * 0.45) * 100) / 100,
    casualVsFormal: pick(rand, ["casual", "mixed", "formal"] as const),
  };
}

function smsSlice(rand: () => number): SmsSyntheticSlice {
  const last = Math.floor(rand() * 9000000000) + 1000000000;
  return {
    phoneE164: `+1${last}`,
    smsReachable: rand() > 0.25,
    shortMessagePreferred: rand() > 0.35,
    optInStatus: pick(rand, ["opted_in", "transactional_only", "unknown"] as const),
    responseTendency: pick(rand, ["fast", "normal", "slow"] as const),
    urgencyTolerance: pick(rand, ["low", "medium", "high"] as const),
  };
}

function messages(rand: () => number): SyntheticMessageStub[] {
  const chans: OutreachChannel[] = ["whatsapp", "instagram", "sms"];
  const out: SyntheticMessageStub[] = [];
  const n = 2 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    out.push({
      channel: pick(rand, chans),
      snippet: pick(rand, [
        "\"Still on for Sat?\" (demo)",
        "\"Sent a pin for the cafe\" (demo)",
        "\"Running 10 late\" (demo)",
        "\"Can't do tonight — tomorrow?\" (demo)",
      ]),
      atIso: new Date(Date.now() - Math.floor(rand() * 86400000 * 5)).toISOString(),
    });
  }
  return out;
}

function deliveries(rand: () => number): SyntheticDeliveryEvent[] {
  const states: DeliveryEventState[] = ["queued", "sent", "delivered", "seen", "failed"];
  const chans: OutreachChannel[] = ["whatsapp", "instagram", "sms"];
  const out: SyntheticDeliveryEvent[] = [];
  for (let i = 0; i < 3; i++) {
    out.push({
      channel: pick(rand, chans),
      state: pick(rand, states),
      atIso: new Date(Date.now() - Math.floor(rand() * 86400000 * 10)).toISOString(),
    });
  }
  return out;
}

/** Deterministic roster keyed by user + seed (Redis session, user id, etc.). */
export function generateRichPlannerContacts(
  ownerUserId: string,
  seed: string,
  count = 6,
): RichPlannerContact[] {
  const h = hashSeed(`rich:${ownerUserId}:${seed}`);
  const rand = mulberry32(h);
  const n = Math.min(Math.max(count, 1), NAMES.length);
  const out: RichPlannerContact[] = [];
  const used = new Set<number>();
  for (let i = 0; i < n; i++) {
    let idx = Math.floor(rand() * NAMES.length);
    while (used.has(idx)) idx = (idx + 1) % NAMES.length;
    used.add(idx);
    const displayName = NAMES[idx]!;
    const id = `rc_${h}_${idx}_${nanoid(6)}`;
    out.push({
      id,
      displayName,
      relationshipLabel: pick(rand, RELS),
      neighborhood: pick(rand, HOODS),
      activityPreferences: [...pick(rand, ACTIVITY_POOLS)],
      socialComfort: pick(rand, ["introvert", "ambivert", "extrovert"] as const),
      budgetTendency: pick(rand, ["budget", "mid", "flexible"] as const),
      availabilityPattern: pick(rand, [
        "Weekday evenings after 6; Sat daytime.",
        "Sun flexible; avoids late Fri.",
        "Mornings quiet; social blocks Sat PM.",
        "Remote-heavy week; prefers Sun brunch.",
      ]),
      inviteAcceptanceLikelihood: Math.round((0.35 + rand() * 0.55) * 100) / 100,
      preferredChannels: channelPrefs(rand),
      responseBehavior: pick(rand, RESPONSE_BEHAVIORS),
      instagram: igSlice(rand, displayName),
      whatsapp: waSlice(rand),
      sms: smsSlice(rand),
      recentMessages: messages(rand),
      deliveryEvents: deliveries(rand),
      provenance: "synthetic",
    });
  }
  return out;
}
