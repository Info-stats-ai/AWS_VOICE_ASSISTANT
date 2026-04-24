import { cacheGet, cacheSet } from "@/lib/cache";
import { rateLimitKey } from "@/lib/redisKeys";

export type RateLimitConfig = {
  windowSeconds: number;
  maxRequests: number;
};

export const RATE_LIMITS: Record<string, RateLimitConfig> = {
  "plan-generate": {
    windowSeconds: parseInt(process.env.RATE_LIMIT_PLAN_WINDOW ?? "60", 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_PLAN_MAX ?? "20", 10),
  },
  "place-search": {
    windowSeconds: parseInt(process.env.RATE_LIMIT_PLACES_WINDOW ?? "60", 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_PLACES_MAX ?? "60", 10),
  },
  "outreach-preview": {
    windowSeconds: parseInt(process.env.RATE_LIMIT_OUTREACH_WINDOW ?? "60", 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_OUTREACH_MAX ?? "40", 10),
  },
};

/** In-memory fallback counters: key → { count, expiresAt } */
const memCounters = new Map<string, { count: number; expiresAt: number }>();

export async function checkRateLimit(
  category: string,
  userId: string,
): Promise<{
  allowed: boolean;
  remaining: number;
  retryAfterSeconds?: number;
}> {
  const config = RATE_LIMITS[category];
  if (!config) {
    // Unknown category — allow by default
    return { allowed: true, remaining: Infinity };
  }

  const key = rateLimitKey(category, userId);
  const { windowSeconds, maxRequests } = config;

  // Try Redis-backed counter via cacheGet/cacheSet
  try {
    const raw = await cacheGet(key);
    const currentCount = raw ? parseInt(raw, 10) : 0;

    if (currentCount >= maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: windowSeconds,
      };
    }

    const newCount = currentCount + 1;
    await cacheSet(key, String(newCount), windowSeconds);

    return {
      allowed: true,
      remaining: maxRequests - newCount,
    };
  } catch {
    // Fall back to in-memory counters
    return checkRateLimitInMemory(key, windowSeconds, maxRequests);
  }
}

function checkRateLimitInMemory(
  key: string,
  windowSeconds: number,
  maxRequests: number,
): { allowed: boolean; remaining: number; retryAfterSeconds?: number } {
  const now = Date.now();
  const entry = memCounters.get(key);

  if (!entry || entry.expiresAt < now) {
    // Start a new window
    memCounters.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: maxRequests - 1 };
  }

  if (entry.count >= maxRequests) {
    const retryAfterSeconds = Math.ceil((entry.expiresAt - now) / 1000);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(retryAfterSeconds, 1),
    };
  }

  entry.count += 1;
  return { allowed: true, remaining: maxRequests - entry.count };
}
