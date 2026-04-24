/**
 * Rich synthetic social + messaging — NOT real Instagram/WhatsApp/SMS data.
 * Use for demos, planner reasoning, and future Cosmo subgraphs.
 */

export type ChannelId = "instagram" | "whatsapp" | "sms";

export type SyntheticMessageDirection = "inbound" | "outbound";

export type SyntheticMessageTurn = {
  id: string;
  channel: ChannelId;
  direction: SyntheticMessageDirection;
  /** Short paraphrase, no real PII. */
  bodySummary: string;
  /** ISO-ish label for demo */
  sentAtLabel: string;
};

export type SyntheticOutreachEvent = {
  id: string;
  channel: ChannelId;
  status: "queued" | "sent" | "delivered" | "seen" | "failed";
  /** Always mock until a live adapter is wired. */
  mock: true;
  previewBody: string;
  createdAtLabel: string;
};

export type InstagramSyntheticProfile = {
  channel: "instagram";
  handle: string;
  displayName: string;
  dmAvailable: boolean;
  recentInteractionCount: number;
  averageReplyDelayLabel: string;
  tonePreference: "warm" | "dry" | "playful";
  mutualActivityInterests: string[];
  lastDmSummary: string;
  /** 0–1 */
  socialEnergyScore: number;
};

export type WhatsappSyntheticProfile = {
  channel: "whatsapp";
  waAccountLabel: string;
  displayName: string;
  reachability: boolean;
  lastConversationSummary: string;
  averageReplyDelayLabel: string;
  preferredInviteStyle: "voice_note_first" | "short_text" | "group_poll";
  /** 0–1 */
  seenRateScore: number;
  /** 0–1 */
  deliveryReliabilityScore: number;
  casualVsFormal: "casual" | "neutral" | "formal";
};

export type SmsSyntheticProfile = {
  channel: "sms";
  displayName: string;
  /** E.164-style synthetic, not a real subscriber. */
  phonePlaceholder: string;
  carrierAgnosticLabel: string;
  smsReachable: boolean;
  shortMessagePreferred: boolean;
  optInSynthetic: boolean;
  responseTendency: "fast" | "normal" | "slow";
  urgencyTolerance: "low" | "medium" | "high";
};

export type UnifiedSyntheticPerson = {
  id: string;
  /** Higher = try first when multi-channel. */
  channelRank: ChannelId[];
  instagram?: InstagramSyntheticProfile;
  whatsapp?: WhatsappSyntheticProfile;
  sms?: SmsSyntheticProfile;
  weekendHabits: string;
  neighborhoodAffinity: string;
  workScheduleRoughness: "9-5" | "shift" | "flex" | "student_hours";
  inviteAcceptanceLikelihood: number;
  availabilityPatternSummary: string;
  venuePreferences: string[];
  budgetTendency: "low" | "mid" | "flexible";
  socialComfort: "introvert" | "ambivert" | "extrovert";
  messageHistory: SyntheticMessageTurn[];
  outreachEvents: SyntheticOutreachEvent[];
  provenance: "synthetic";
};
