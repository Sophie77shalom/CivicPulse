export type LimitCheck = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

type Entry = { count: number; resetAt: number };

export type LoginLimiter = {
  check(key: string, nowMs?: number): LimitCheck;
  fail(key: string, nowMs?: number): void;
  reset(key: string): void;
  size(): number;
};

/** In-memory, per-process guard — enough for a single-instance demo deployment. */
export function createLoginLimiter(
  options: { limit?: number; windowMs?: number } = {},
): LoginLimiter {
  const limit = options.limit ?? 5;
  const windowMs = options.windowMs ?? 10 * 60_000;
  const entries = new Map<string, Entry>();

  return {
    check(key, nowMs = Date.now()) {
      const entry = entries.get(key);
      if (!entry || entry.resetAt <= nowMs) {
        if (entry) entries.delete(key);
        return { allowed: true, remaining: limit, retryAfterSeconds: 0 };
      }
      if (entry.count >= limit) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - nowMs) / 1000)),
        };
      }
      return { allowed: true, remaining: limit - entry.count, retryAfterSeconds: 0 };
    },
    fail(key, nowMs = Date.now()) {
      const entry = entries.get(key);
      if (!entry || entry.resetAt <= nowMs) {
        entries.set(key, { count: 1, resetAt: nowMs + windowMs });
        return;
      }
      entry.count += 1;
    },
    reset(key) {
      entries.delete(key);
    },
    size() {
      return entries.size;
    },
  };
}

export const loginLimiter = createLoginLimiter();
