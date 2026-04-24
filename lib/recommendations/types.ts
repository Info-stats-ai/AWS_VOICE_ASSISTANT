/**
 * Rich planner-facing contact model: synthetic fixtures + room for imported rows.
 * Channel fields describe *preferences and synthetic telemetry only* — not live DMs.
 */

export type OutreachChannel = "whatsapp" | "instagram" | "sms";

export type DeliveryEventState =
  | "queued"
  | "sent"
  | "delivered"
  | "seen"
  | "failed";

export type InstagramSyntheticSlice = {
  handle: string;
  displayName: string;
  dmReachable: boolean;
  recentInteractionCount: number;
  averageReplyDelayMinutes: number;
  tonePreference: "warm" | "dry" | "playful" | "minimal";
  lastDmSummary: string;
  socialEnergyScore: number;
};

export type WhatsappSyntheticSlice = {
  phoneLinkedAccountId: string;
  reachability: "high" | "medium" | "low";
  lastChatSummary: string;
  averageReplyDelayMinutes: number;
  seenRateScore: number;
  preferredInviteStyle: "voice_note_first" | "short_text" | "plan_block";
  deliveryReliabilityScore: number;
  casualVsFormal: "casual" | "mixed" | "formal";
};

export type SmsSyntheticSlice = {
  phoneE164: string;
  smsReachable: boolean;
  shortMessagePreferred: boolean;
  optInStatus: "opted_in" | "transactional_only" | "unknown";
  responseTendency: "fast" | "normal" | "slow";
  urgencyTolerance: "low" | "medium" | "high";
};

export type SyntheticMessageStub = {
  channel: OutreachChannel;
  snippet: string;
  atIso: string;
};

export type SyntheticDeliveryEvent = {
  channel: OutreachChannel;
  state: DeliveryEventState;
  atIso: string;
};

export type RichPlannerContact = {
  id: string;
  displayName: string;
  relationshipLabel: string;
  neighborhood: string;
  activityPreferences: string[];
  socialComfort: "introvert" | "ambivert" | "extrovert";
  budgetTendency: "budget" | "mid" | "flexible";
  /** Human-readable rhythm, e.g. "weekday evenings, Sat daytime". */
  availabilityPattern: string;
  inviteAcceptanceLikelihood: number;
  preferredChannels: Record<OutreachChannel, boolean>;
  responseBehavior: string;
  instagram: InstagramSyntheticSlice;
  whatsapp: WhatsappSyntheticSlice;
  sms: SmsSyntheticSlice;
  recentMessages: SyntheticMessageStub[];
  deliveryEvents: SyntheticDeliveryEvent[];
  provenance: "synthetic" | "imported";
};

export type ParsedHangoutIntent = {
  activities: string[];
  wantsNow: boolean;
  wantsEvening: boolean;
  wantsWeekend: boolean;
  channelHints: OutreachChannel[];
  locationHint: "near_me" | "unspecified";
};

export type RankedFriend = {
  contact: RichPlannerContact;
  score: number;
  availabilityNote: string;
  activityFitNote: string;
  channelNote: string;
  busyScore: number;
};

export type FriendRecommendationPayload = {
  ok: true;
  spoken: string;
  screen: string;
  highlights: string[];
  actions: { id: string; label: string; kind: string; payload?: Record<string, unknown> }[];
  dataMode: "synthetic" | "imported" | "live";
  metadata: {
    calendarMode: "synthetic" | "google_live" | "google_unavailable";
    timeZone: string;
    intent: ParsedHangoutIntent;
  };
  recommendations: {
    contactId: string;
    displayName: string;
    score: number;
    summaryLine: string;
    availabilityNote: string;
    channelNote: string;
    activityFitNote: string;
  }[];
};
