import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/server";
import { noStore } from "@/lib/api/errors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 401, headers: noStore },
    );
  }
  return NextResponse.json(
    {
      authenticated: true,
      user: { name: session.name, username: session.username },
      expiresAt: new Date(session.expiresAt).toISOString(),
    },
    { headers: noStore },
  );
}
