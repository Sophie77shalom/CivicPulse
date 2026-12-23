import { NextResponse } from "next/server";
import { apiError, noStore, tooManyRequests } from "@/lib/api/errors";
import { clientKey, intakeLimiter } from "@/lib/api/rate-limit";
import { toReportView } from "@/lib/domain/types";
import { detectLanguage, receiptForSubmitted } from "@/lib/intake/inbound";
import { getActiveReportService } from "@/lib/reports/active";
import { theme } from "@/lib/theme";
import { inferRouting } from "@/lib/triage/infer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type SmsBody = {
  text?: unknown;
  categoryId?: unknown;
  zoneId?: unknown;
};

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function POST(request: Request) {
  const gate = intakeLimiter.take(clientKey(request));
  if (!gate.allowed) return tooManyRequests(gate.retryAfterSeconds);

  try {
    const body = (await request.json().catch(() => null)) as SmsBody | null;
    const text = typeof body?.text === "string" ? body.text.trim().slice(0, 280) : "";
    const routing = inferRouting(text, theme);
    const language = detectLanguage(text);

    const result = await (await getActiveReportService()).submit({
      categoryId:
        stringOrNull(body?.categoryId) ?? routing.categoryId ?? theme.categories[0].id,
      zoneId: stringOrNull(body?.zoneId) ?? routing.zoneId ?? theme.zones[0].id,
      landmark: null,
      text,
      photoDataUrl: null,
      reporterId: null,
      channel: "sms",
      language,
    });

    const receipt = receiptForSubmitted(
      {
        ref: result.report.ref,
        urgency: result.report.urgency,
        merged: result.merged,
        reportCount: result.report.reportCount,
      },
      theme,
      new URL(request.url).origin,
      language,
    );

    return NextResponse.json(
      {
        report: toReportView(result.report),
        merged: result.merged,
        outcome: result.outcome,
        ref: result.report.ref,
        routing,
        language,
        receipt,
      },
      { status: 201, headers: noStore },
    );
  } catch (error) {
    return apiError(error);
  }
}
