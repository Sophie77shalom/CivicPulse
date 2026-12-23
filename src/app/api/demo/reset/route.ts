import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/server";
import { safeNextPath } from "@/lib/mode";
import { getActiveMode } from "@/lib/mode/server";
import { resetDemoStore } from "@/lib/reports/container";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to reset demo data." }, { status: 401 });
  }
  if ((await getActiveMode()) !== "demo") {
    return NextResponse.json(
      { error: "Demo data can only be reset from the demo workspace." },
      { status: 409 },
    );
  }

  const form = await request.formData().catch(() => null);
  await resetDemoStore();

  const next = safeNextPath(form?.get("next")?.toString(), "/dashboard");
  return NextResponse.redirect(new URL(next, request.url), 303);
}
