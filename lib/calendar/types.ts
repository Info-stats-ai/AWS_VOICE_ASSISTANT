/** Calendar domain types — synthetic-first; Google live is optional behind OAuth + durable token store. */

export type CalendarDataSource = "synthetic" | "google";

export type CalendarConnectionStatus =
  | "disconnected"
  | "oauth_configured"
  | "connected_live"
  | "error";

export type BusyBlock = {
  start: string;
  end: string;
  /** synthetic | google_event */
  kind: "busy_synthetic" | "busy_google";
  title?: string;
};

export type CalendarStatusPayload = {
  ok: true;
  userId: string;
  /** Default until Google OAuth + token persistence is complete. */
  dataSource: CalendarDataSource;
  connection: CalendarConnectionStatus;
  /** True when client id + secret + redirect are set (server-side only for secret). */
  googleOAuthEnvReady: boolean;
  /** Optional UI hint — set via env, never hardcode user emails in repo. */
  displayEmailHint: string | null;
  timeZone: string;
  spoken: string;
  screen: string;
};

export type CalendarFreeBusyPayload = {
  ok: true;
  userId: string;
  dataSource: CalendarDataSource;
  timeZone: string;
  from: string;
  to: string;
  busy: BusyBlock[];
  /** 0 = wide open, 1 = very busy (synthetic heuristic). */
  calendarBusynessScore: number;
  /** Short line for voice. */
  spoken: string;
  /** Richer summary for UI. */
  screen: string;
};
