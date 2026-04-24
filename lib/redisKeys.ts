/**
 * Central Redis / cache key namespace for the Weekend Planner.
 * `lib/cache.ts` falls back to in-memory when REDIS_URL is unset (local dev);
 * in production, set REDIS_URL (and see README for REDIS_REQUIRED_IN_PRODUCTION).
 *
 * Key shapes:
 *   wp:plan:{hash}          — full plan + places JSON (TTL: PLAN_CACHE_TTL_SECONDS, default 86400)
 *   wp:places:{queryHash}   — place search results (PLACE_CACHE_TTL_SECONDS / route default)
 *   wp:rate:{category}:{userId} — rate limit sliding window (TTL: window in seconds)
 *   wp:invite:{token}       — invite payload JSON (TTL: invite lifetime)
 *   wp:outreach:session:{userId}:{sessionId} — transient outreach UI state (TTL ~1h)
 *   wp:import:preview:{userId}:{sessionId}   — dry-run import payload JSON (TTL ~15m)
 *   wp:calendar:oauth:state:{state}        — OAuth CSRF state JSON (TTL ~10m)
 *   wp:calendar:freebusy:{userId}:{range}  — cached free/busy JSON (TTL few min)
 *   wp:calendar:preview:{userId}:{sessionId} — calendar import dry-run (TTL ~15m)
 */

export const KEY_PREFIX = "wp:" as const;

export function planCacheKey(hashPart: string): string {
  return `${KEY_PREFIX}plan:${hashPart}`;
}

export function placesCacheKey(queryHash: string): string {
  return `${KEY_PREFIX}places:${queryHash}`;
}

export function rateLimitKey(category: string, userId: string): string {
  return `${KEY_PREFIX}rate:${category}:${userId}`;
}

export function inviteByTokenKey(token: string): string {
  return `${KEY_PREFIX}invite:${token}`;
}

export function outreachSessionKey(userId: string, sessionId: string): string {
  return `${KEY_PREFIX}outreach:session:${userId}:${sessionId}`;
}

export function importPreviewKey(userId: string, sessionId: string): string {
  return `${KEY_PREFIX}import:preview:${userId}:${sessionId}`;
}

export function calendarOAuthStateKey(state: string): string {
  return `${KEY_PREFIX}calendar:oauth:state:${state}`;
}

/** Range key: ISO day strings `from_to` to keep key bounded. */
export function calendarFreeBusyCacheKey(userId: string, rangeKey: string): string {
  return `${KEY_PREFIX}calendar:freebusy:${userId}:${rangeKey}`;
}

export function calendarPreviewKey(userId: string, sessionId: string): string {
  return `${KEY_PREFIX}calendar:preview:${userId}:${sessionId}`;
}

export const DEFAULT_TTL = {
  planCacheSeconds: () =>
    parseInt(process.env.PLAN_CACHE_TTL_SECONDS ?? "86400", 10),
  placeCacheSeconds: () =>
    parseInt(process.env.PLACE_CACHE_TTL_SECONDS ?? "3600", 10),
  outreachSessionSeconds: () =>
    parseInt(process.env.OUTREACH_SESSION_TTL_SECONDS ?? "3600", 10),
  importPreviewSeconds: () =>
    parseInt(process.env.IMPORT_PREVIEW_TTL_SECONDS ?? "900", 10),
  calendarOAuthStateSeconds: () =>
    parseInt(process.env.CALENDAR_OAUTH_STATE_TTL_SECONDS ?? "600", 10),
  calendarFreeBusyCacheSeconds: () =>
    parseInt(process.env.CALENDAR_FREEBUSY_CACHE_SECONDS ?? "300", 10),
  calendarPreviewSeconds: () =>
    parseInt(process.env.CALENDAR_PREVIEW_TTL_SECONDS ?? "900", 10),
} as const;
