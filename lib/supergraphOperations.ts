import { isDiligenceEnabled } from "@/lib/types";

const PLANNER_OPS = [
  "PlanGenerate",
  "PlaceSearch",
  "FriendList",
  "SyntheticContacts",
  "InviteCreate",
  "InviteRespond",
  "AvailabilityQuery",
  "OutreachPreview",
  "OutreachSimulate",
  "ImportPreview",
  "CalendarStatus",
  "CalendarFreeBusy",
  "FriendRecommendations",
] as const;

const DILIGENCE_OPS = [
  "DealDive",
  "Diligence",
  "dive",
  "LocalGuide",
  "localGuide",
] as const;

/** Operation names supported by GET /api/supergraph and POST (when not proxying to Cosmo). */
export function getSupergraphOperationNames(): string[] {
  if (isDiligenceEnabled()) {
    return [...PLANNER_OPS, ...DILIGENCE_OPS];
  }
  return [...PLANNER_OPS];
}
