import { describe, expect, it } from "vitest";
import { resolveAuthConfig } from "@/lib/auth/config";
import { constantTimeEqual, verifyCredentials } from "@/lib/auth/credentials";
import { createLoginLimiter } from "@/lib/auth/rate-limit";
import {
  createSessionToken,
  safeNextPath,
  SESSION_TTL_SECONDS,
  verifySessionToken,
} from "@/lib/auth/session";

const NOW = Date.UTC(2026, 10, 21, 9, 0, 0);
const SECRET = "test-session-secret";

describe("session tokens", () => {
  it("round-trips the coordinator identity", () => {
    const token = createSessionToken(
      { username: "coordinator", name: "Amina Coordinator" },
      SECRET,
      NOW,
    );
    const session = verifySessionToken(token, SECRET, NOW + 1_000);
    expect(session).toEqual({
      username: "coordinator",
      name: "Amina Coordinator",
      expiresAt: NOW + SESSION_TTL_SECONDS * 1000,
    });
  });

  it("rejects a tampered body or signature", () => {
    const token = createSessionToken({ username: "coordinator", name: "Amina" }, SECRET, NOW);
    const [version, body, signature] = token.split(".");
    const flipped = body.slice(0, -2) + (body.endsWith("A") ? "B" : "A") + body.slice(-1);
    expect(verifySessionToken(`${version}.${flipped}.${signature}`, SECRET, NOW)).toBeNull();
    expect(verifySessionToken(`${version}.${body}.${signature.slice(0, -2)}AA`, SECRET, NOW)).toBeNull();
  });

  it("rejects a token signed with another secret", () => {
    const token = createSessionToken({ username: "coordinator", name: "Amina" }, SECRET, NOW);
    expect(verifySessionToken(token, "another-secret", NOW)).toBeNull();
  });

  it("rejects expired and malformed tokens", () => {
    const token = createSessionToken({ username: "coordinator", name: "Amina" }, SECRET, NOW, 60);
    expect(verifySessionToken(token, SECRET, NOW + 59_000)).not.toBeNull();
    expect(verifySessionToken(token, SECRET, NOW + 61_000)).toBeNull();
    expect(verifySessionToken("", SECRET, NOW)).toBeNull();
    expect(verifySessionToken("v2.abc.def", SECRET, NOW)).toBeNull();
    expect(verifySessionToken("not-a-token", SECRET, NOW)).toBeNull();
  });
});

describe("safeNextPath", () => {
  it("keeps same-origin workspace paths", () => {
    expect(safeNextPath("/board")).toBe("/board");
    expect(safeNextPath("/dashboard?tab=today")).toBe("/dashboard?tab=today");
  });

  it("falls back for open redirects and auth paths", () => {
    expect(safeNextPath("https://evil.example/board")).toBe("/dashboard");
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
    expect(safeNextPath("/\\evil.example")).toBe("/dashboard");
    expect(safeNextPath("/login?next=/board")).toBe("/dashboard");
    expect(safeNextPath("/api/export")).toBe("/dashboard");
    expect(safeNextPath("")).toBe("/dashboard");
    expect(safeNextPath(null)).toBe("/dashboard");
    expect(safeNextPath(`/${"a".repeat(600)}`)).toBe("/dashboard");
  });
});

describe("coordinator credentials", () => {
  it("accepts only the exact pair", () => {
    const expected = { username: "coordinator", password: "civicpulse" };
    expect(verifyCredentials(expected, expected)).toBe(true);
    expect(verifyCredentials({ username: "coordinator", password: "wrong" }, expected)).toBe(false);
    expect(verifyCredentials({ username: "someone", password: "civicpulse" }, expected)).toBe(false);
    expect(constantTimeEqual("same", "same")).toBe(true);
    expect(constantTimeEqual("short", "a much longer value")).toBe(false);
  });
});

describe("auth config", () => {
  it("uses the demo defaults when nothing is configured", () => {
    const config = resolveAuthConfig({});
    expect(config.demo).toBe(true);
    expect(config.username).toBe("coordinator");
    expect(config.password).toBe("civicpulse");
    expect(config.secret.length).toBeGreaterThanOrEqual(32);
  });

  it("honors environment overrides and stops advertising the demo", () => {
    const config = resolveAuthConfig({
      CIVICPULSE_AUTH_USER: "ops-lead",
      CIVICPULSE_AUTH_PASSWORD: "long-production-password",
      CIVICPULSE_AUTH_NAME: "Ops Lead",
      CIVICPULSE_SESSION_SECRET: "explicit-secret",
    });
    expect(config).toMatchObject({
      username: "ops-lead",
      password: "long-production-password",
      displayName: "Ops Lead",
      secret: "explicit-secret",
      demo: false,
    });
  });
});

describe("login rate limiter", () => {
  it("locks a key after repeated failures and recovers after the window", () => {
    const limiter = createLoginLimiter({ limit: 3, windowMs: 60_000 });
    expect(limiter.check("ip:1", NOW).allowed).toBe(true);
    limiter.fail("ip:1", NOW);
    limiter.fail("ip:1", NOW);
    limiter.fail("ip:1", NOW);
    const locked = limiter.check("ip:1", NOW + 1_000);
    expect(locked.allowed).toBe(false);
    expect(locked.retryAfterSeconds).toBe(59);
    expect(limiter.check("ip:1", NOW + 61_000).allowed).toBe(true);
  });

  it("resets on success and keeps keys independent", () => {
    const limiter = createLoginLimiter({ limit: 1, windowMs: 60_000 });
    limiter.fail("pair:a", NOW);
    expect(limiter.check("pair:a", NOW).allowed).toBe(false);
    expect(limiter.check("pair:b", NOW).allowed).toBe(true);
    limiter.reset("pair:a");
    expect(limiter.check("pair:a", NOW).allowed).toBe(true);
    expect(limiter.size()).toBe(0);
  });
});
