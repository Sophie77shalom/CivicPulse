import type { LimitCheck } from "@/lib/auth/rate-limit";

type Entry = { count: number; resetAt: number };

export type IntakeLimiter = {
  take(key: string, nowMs?: number): LimitCheck;
  reset(key: string): void;
  size(): number;
};

export const INTAKE_LIMIT = 20;
export const INTAKE_WINDOW_MS = 10 * 60_000;

/** In-memory, per-process guard for public intake — resets on restart or deploy. */
export function createIntakeLimiter(
  options: { limit?: number; windowMs?: number } = {},
): IntakeLimiter {
  const limit = options.limit ?? INTAKE_LIMIT;
  const windowMs = options.windowMs ?? INTAKE_WINDOW_MS;
  const entries = new Map<string, Entry>();

  return {
    take(key, nowMs = Date.now()) {
      const entry = entries.get(key);
      if (!entry || entry.resetAt <= nowMs) {
        entries.set(key, { count: 1, resetAt: nowMs + windowMs });
        return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
      }
      if (entry.count >= limit) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - nowMs) / 1000)),
        };
      }
      entry.count += 1;
      return { allowed: true, remaining: limit - entry.count, retryAfterSeconds: 0 };
    },
    reset(key) {
      entries.delete(key);
    },
    size() {
      return entries.size;
    },
  };
}

export const intakeLimiter = createIntakeLimiter();

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "local";
}
