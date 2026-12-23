import { NextResponse } from "next/server";
import { resolveAuthConfig } from "@/lib/auth/config";
import { getSession, sessionCookie } from "@/lib/auth/server";
import {
  createSessionToken,
  SESSION_TTL_SECONDS,
} from "@/lib/auth/session";
import { noStore } from "@/lib/api/errors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Your session has ended. Sign in again to continue." },
      { status: 401, headers: noStore },
    );
  }

  const config = resolveAuthConfig();
  const issuedAt = Date.now();
  const token = createSessionToken(
    { username: session.username, name: session.name },
    config.secret,
    issuedAt,
  );
  const response = NextResponse.json(
    {
      ok: true,
      expiresAt: new Date(issuedAt + SESSION_TTL_SECONDS * 1000).toISOString(),
    },
    { headers: noStore },
  );
  response.cookies.set({ ...sessionCookie(token), maxAge: SESSION_TTL_SECONDS });
  return response;
}
