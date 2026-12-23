import { NextResponse } from "next/server";
import { noStore } from "@/lib/api/errors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      service: "civicpulse",
      storage: process.env.SUPABASE_URL ? "supabase" : "json",
      aiTriage: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
      time: new Date().toISOString(),
    },
    { headers: noStore },
  );
}
