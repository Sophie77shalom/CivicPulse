import { NextResponse } from "next/server";
import { modeCookie, normalizeMode, safeNextPath } from "@/lib/mode";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const mode = normalizeMode(form?.get("mode")?.toString());
  if (!mode) {
    return NextResponse.json({ error: "Unknown workspace mode." }, { status: 400 });
  }

  const next = safeNextPath(form?.get("next")?.toString());
  const response = NextResponse.redirect(new URL(next, request.url), 303);
  response.cookies.set(modeCookie(mode));
  return response;
}
