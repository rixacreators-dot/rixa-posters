const rateBuckets = new Map();

/**
 * Simple sliding-window rate limiter keyed by user/route.
 * Prevents excessive AI or upload bursts while allowing normal interactive workflows.
 */
export function checkRateLimit({ key, limit = 20, windowMs = 60_000 }) {
  const now = Date.now();
  const windowStart = now - windowMs;
  const existing = rateBuckets.get(key) || [];
  const active = existing.filter((ts) => ts > windowStart);

  if (active.length >= limit) {
    const oldest = active[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, active);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  active.push(now);
  rateBuckets.set(key, active);

  // Periodic cleanup to avoid unbounded memory growth
  if (rateBuckets.size > 2000) {
    for (const [k, timestamps] of rateBuckets.entries()) {
      const valid = timestamps.filter((t) => t > windowStart);
      if (valid.length === 0) rateBuckets.delete(k);
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - active.length),
    retryAfterSec: 0,
  };
}
