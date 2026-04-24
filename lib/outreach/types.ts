import type { DualAssistantResponse } from "@/lib/voiceContract";

export const OUTREACH_CHANNELS = ["whatsapp", "instagram", "sms"] as const;
export type OutreachChannel = (typeof OUTREACH_CHANNELS)[number];

export type ChannelPreference = Partial<Record<OutreachChannel, boolean>>;

/** Rich synthetic persona — not persisted until user imports / saves. */
export type SyntheticContact = {
  id: string;
  displayName: string;
  relationship: string;
  channels: ChannelPreference;
  /** Coarse city / neighborhood label only — no precise home address. */
  locationRough: string;
  interests: string[];
  availabilityWindows: string[];
  conversationRecency: "today" | "this_week" | "this_month" | "older";
  responsiveness: number; // 0–1
  inviteLikelihood: number; // 0–1
  budgetTendency: "low" | "mid" | "flexible";
  socialComfort: "introvert" | "ambivert" | "extrovert";
  weekendPreference: string;
  /** Explicit: synthetic fixture. */
  provenance: "synthetic";
};

export type OutreachMessagePreview = {
  channel: OutreachChannel;
  /** What would be sent — still mock until provider adapter. */
  body: string;
  /** Provider-specific quirks called out in UI. */
  disclaimer: string;
};

export type MockDeliveryResult = {
  deliveryId: string;
  channel: OutreachChannel;
  status: "queued" | "delivered" | "failed";
  simulatedLatencyMs: number;
  /** Never true in synthetic mode. */
  usedLiveProvider: false;
};

export type OutreachPreviewPayload = {
  planTitle?: string;
  planDescription?: string;
  contactIds?: string[];
  /** When true, merge real DB contacts by id; else use synthetic roster only. */
  useRealContacts?: boolean;
};

export type OutreachPreviewResult = DualAssistantResponse & {
  channelPreviews: OutreachMessagePreview[];
  syntheticContactsUsed: SyntheticContact[];
  realContactsUsed: number;
};
