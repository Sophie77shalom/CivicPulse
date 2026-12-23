import { NextResponse } from "next/server";
import { resolveAuthConfig } from "@/lib/auth/config";
import { verifyCredentials } from "@/lib/auth/credentials";
import { loginLimiter } from "@/lib/auth/rate-limit";
import {
  createSessionToken,
  safeNextPath,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
} from "@/lib/auth/session";
import { sessionCookie } from "@/lib/auth/server";
import { noStore } from "@/lib/api/errors";
import { clientKey } from "@/lib/api/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type LoginBody = { username?: unknown; password?: unknown; next?: unknown };

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as LoginBody | null;
  if (
    !body ||
    typeof body.username !== "string" ||
    typeof body.password !== "string" ||
    !body.username.trim() ||
    !body.password
  ) {
    return NextResponse.json(
      { error: "Enter both your username and password." },
      { status: 422, headers: noStore },
    );
  }

  const username = body.username.trim().slice(0, 120);
  const password = body.password.slice(0, 200);
  const address = clientKey(request);
  const keys = [`ip:${address}`, `pair:${address}|${username.toLowerCase()}`];

  for (const key of keys) {
    const gate = loginLimiter.check(key);
    if (!gate.allowed) {
      const minutes = Math.ceil(gate.retryAfterSeconds / 60);
      return NextResponse.json(
        {
          error: `Too many sign-in attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
        },
        {
          status: 429,
          headers: { ...noStore, "Retry-After": String(gate.retryAfterSeconds) },
        },
      );
    }
  }

  const config = resolveAuthConfig();
  if (!verifyCredentials({ username, password }, config)) {
    for (const key of keys) loginLimiter.fail(key);
    return NextResponse.json(
      { error: "That username and password do not match." },
      { status: 401, headers: noStore },
    );
  }

  for (const key of keys) loginLimiter.reset(key);

  const token = createSessionToken(
    { username: config.username, name: config.displayName },
    config.secret,
  );
  const redirectTo = safeNextPath(typeof body.next === "string" ? body.next : null);

  const response = NextResponse.json(
    { ok: true, redirectTo, user: { name: config.displayName } },
    { headers: noStore },
  );
  response.cookies.set({ ...sessionCookie(token), maxAge: SESSION_TTL_SECONDS });
  return response;
}
