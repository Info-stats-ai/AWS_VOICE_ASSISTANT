import Redis from "ioredis";

type CacheEntry = { value: string; expiresAt: number };
const memCache = new Map<string, CacheEntry>();

let _redis: Redis | null = null;
let _redisFailed = false;

function getRedis(): Redis | null {
  if (_redisFailed) return null;
  if (_redis) return _redis;
  const url = process.env.REDIS_URL;
  if (!url) return null;
  try {
    _redis = new Redis(url, {
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
      lazyConnect: false,
    });
    _redis.on("error", () => {
      _redisFailed = true;
    });
    return _redis;
  } catch {
    _redisFailed = true;
    return null;
  }
}

export async function cacheGet(key: string): Promise<string | null> {
  const r = getRedis();
  if (r) {
    try {
      return await r.get(key);
    } catch {
      // fall through to mem cache
    }
  }
  const entry = memCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    memCache.delete(key);
    return null;
  }
  return entry.value;
}

export async function cacheSet(
  key: string,
  value: string,
  ttlSec: number,
): Promise<void> {
  const r = getRedis();
  if (r) {
    try {
      await r.set(key, value, "EX", ttlSec);
      return;
    } catch {
      // fall through
    }
  }
  memCache.set(key, { value, expiresAt: Date.now() + ttlSec * 1000 });
}

export function cacheBackend(): "redis" | "memory" {
  return getRedis() ? "redis" : "memory";
}
