/**
 * Dual output for voice + screen — every assistant-facing response should be shapable into this.
 * `spoken` is short, natural for TTS; `screen` is richer for UI.
 */

export type AssistantAction = {
  id: string;
  label: string;
  kind: "open_url" | "retry" | "select_channel" | "confirm_send" | "none";
  payload?: Record<string, unknown>;
};

/** Optional machine-facing hints for UI + downstream tools (not read aloud by default). */
export type DualResponseMetadata = {
  /** 0–1 planner confidence when applicable. */
  planConfidence?: number;
  /** e.g. ["instagram","sms"] priority order for outreach UI. */
  channelPriority?: string[];
  /** Calendar signal source for this response. */
  calendarMode?: "synthetic" | "google_live" | "google_unavailable";
  /** IANA tz used for calendar windows when set. */
  timeZone?: string;
};

export type DualAssistantResponse = {
  /** Short line for speechSynthesis / Vapi readout (max ~280 chars recommended). */
  spoken: string;
  /** Richer copy for the dashboard (markdown-friendly plain text). */
  screen: string;
  /** Optional structured bullets for UI cards. */
  highlights?: string[];
  actions: AssistantAction[];
  /** Always synthetic until a real provider adapter is wired. */
  dataMode: "synthetic" | "imported" | "live";
  /** Planner / calendar / channel hints for cards and Vapi tool payloads. */
  metadata?: DualResponseMetadata;
};
