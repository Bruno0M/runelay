import { RATE_LIMIT_WINDOW_MS } from "@/modules/auth/constants/auth.constants";
import { EVICTION_TARGET_RATIO, RATE_LIMIT_MAX_KEYS } from "@/shared/constants/edge.constants";

const windows = new Map<string, number[]>();
let sweptAt = 0;

const sweep = (now: number) => {
  if (now - sweptAt < RATE_LIMIT_WINDOW_MS && windows.size < RATE_LIMIT_MAX_KEYS) return;
  sweptAt = now;
  for (const [key, hits] of windows) {
    if (now - (hits[hits.length - 1] ?? 0) >= RATE_LIMIT_WINDOW_MS) windows.delete(key);
  }
  for (const key of windows.keys()) {
    if (windows.size <= RATE_LIMIT_MAX_KEYS * EVICTION_TARGET_RATIO) break;
    windows.delete(key);
  }
};

export const trackedRateLimitKeys = () => windows.size;

export const consumeRateLimit = (key: string, limit: number, now = Date.now()) => {
  sweep(now);
  const recent = (windows.get(key) ?? []).filter((at) => now - at < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= limit) {
    windows.delete(key);
    windows.set(key, recent);
    return { allowed: false, retryAfter: Math.ceil((RATE_LIMIT_WINDOW_MS - (now - (recent[0] ?? now))) / 1000) };
  }
  recent.push(now);
  windows.delete(key);
  windows.set(key, recent);
  return { allowed: true, retryAfter: 0 };
};
