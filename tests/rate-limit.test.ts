import { describe, expect, it } from "vitest";
import { tooManyRequests } from "@/lib/api/errors";
import {
  clientKey,
  createIntakeLimiter,
  INTAKE_LIMIT,
  INTAKE_WINDOW_MS,
} from "@/lib/api/rate-limit";

describe("createIntakeLimiter", () => {
  it("allows up to the limit and then blocks with a retry hint", () => {
    const limiter = createIntakeLimiter({ limit: 2, windowMs: 60_000 });
    const start = 1_000_000;

    expect(limiter.take("ip:1", start)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
    expect(limiter.take("ip:1", start + 1)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });
    expect(limiter.take("ip:1", start + 30_000)).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 30,
    });
  });

  it("reopens the window once it expires", () => {
    const limiter = createIntakeLimiter({ limit: 1, windowMs: 1_000 });
    limiter.take("ip:1", 0);
    expect(limiter.take("ip:1", 999).allowed).toBe(false);
    expect(limiter.take("ip:1", 1_000).allowed).toBe(true);
  });

  it("tracks each network key separately", () => {
    const limiter = createIntakeLimiter({ limit: 1, windowMs: 1_000 });
    expect(limiter.take("ip:1", 0).allowed).toBe(true);
    expect(limiter.take("ip:2", 0).allowed).toBe(true);
    expect(limiter.take("ip:1", 0).allowed).toBe(false);
  });

  it("can reset a single key", () => {
    const limiter = createIntakeLimiter({ limit: 1, windowMs: 1_000 });
    limiter.take("ip:1", 0);
    expect(limiter.take("ip:1", 0).allowed).toBe(false);
    limiter.reset("ip:1");
    expect(limiter.take("ip:1", 0).allowed).toBe(true);
    expect(limiter.size()).toBe(1);
  });

  it("uses a 20-per-10-minute budget by default", () => {
    expect(INTAKE_LIMIT).toBe(20);
    expect(INTAKE_WINDOW_MS).toBe(10 * 60_000);
  });
});

describe("clientKey", () => {
  it("uses the first forwarded address", () => {
    const request = new Request("http://localhost/api/reports", {
      headers: { "x-forwarded-for": "203.0.113.5, 10.0.0.1" },
    });
    expect(clientKey(request)).toBe("203.0.113.5");
  });

  it("falls back to x-real-ip", () => {
    const request = new Request("http://localhost/api/sms", {
      headers: { "x-real-ip": "198.51.100.7" },
    });
    expect(clientKey(request)).toBe("198.51.100.7");
  });

  it("uses a local key when no address headers exist", () => {
    expect(clientKey(new Request("http://localhost/api/sms"))).toBe("local");
  });
});

describe("tooManyRequests", () => {
  it("returns 429 with Retry-After and a non-cacheable body", async () => {
    const response = tooManyRequests(90);
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("90");
    expect(response.headers.get("Cache-Control")).toContain("no-store");

    const body = (await response.json()) as {
      error: string;
      retryAfterSeconds: number;
    };
    expect(body.retryAfterSeconds).toBe(90);
    expect(body.error).toContain("2 minutes");
  });
});
