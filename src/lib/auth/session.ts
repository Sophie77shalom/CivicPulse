import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "civicpulse_session";
export const SESSION_TTL_SECONDS = 8 * 60 * 60;

export type Session = {
  username: string;
  name: string;
  expiresAt: number;
};

type Payload = {
  v: 1;
  u: string;
  n: string;
  exp: number;
};

function encode(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

function signature(body: string, secret: string): string {
  return createHmac("sha256", secret).update(`v1.${body}`).digest("base64url");
}

export function createSessionToken(
  identity: { username: string; name: string },
  secret: string,
  now: number = Date.now(),
  ttlSeconds: number = SESSION_TTL_SECONDS,
): string {
  const payload: Payload = {
    v: 1,
    u: identity.username,
    n: identity.name,
    exp: Math.floor(now / 1000) + ttlSeconds,
  };
  const body = encode(JSON.stringify(payload));
  return `v1.${body}.${signature(body, secret)}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  secret: string,
  now: number = Date.now(),
): Session | null {
  if (!token || token.length > 2048) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return null;

  const expected = Buffer.from(signature(parts[1], secret), "utf8");
  const received = Buffer.from(parts[2], "utf8");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return null;
  }

  try {
    const raw: unknown = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (!raw || typeof raw !== "object") return null;
    const payload = raw as Partial<Payload>;
    if (payload.v !== 1) return null;
    if (typeof payload.u !== "string" || typeof payload.n !== "string") return null;
    if (typeof payload.exp !== "number" || payload.exp * 1000 <= now) return null;
    return { username: payload.u, name: payload.n, expiresAt: payload.exp * 1000 };
  } catch {
    return null;
  }
}

const DEFAULT_NEXT = "/dashboard";

/** Only same-origin workspace paths are allowed as post-login redirects. */
export function safeNextPath(
  value: string | null | undefined,
  fallback: string = DEFAULT_NEXT,
): string {
  if (!value) return fallback;
  const path = value.trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return fallback;
  if (path.includes("\\") || /[\u0000-\u001f]/.test(path)) return fallback;
  if (path.length > 512) return fallback;
  if (path === "/login" || path.startsWith("/login?") || path.startsWith("/login/")) {
    return fallback;
  }
  if (path === "/api" || path.startsWith("/api/")) return fallback;
  return path;
}
