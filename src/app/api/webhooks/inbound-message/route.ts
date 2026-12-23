import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api/errors";
import { toReportView } from "@/lib/domain/types";
import {
  buildTwiml,
  detectLanguage,
  parseInboundMessage,
  receiptForSubmitted,
  receiptForTrack,
  trackCommandRef,
} from "@/lib/intake/inbound";
import { getActiveReportService } from "@/lib/reports/active";
import { theme } from "@/lib/theme";
import { inferRouting } from "@/lib/triage/infer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function readBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  ) {
    const form = await request.formData().catch(() => null);
    if (!form) return null;
    return Object.fromEntries(form.entries());
  }
  return request.json().catch(() => null);
}

function wantsTwiml(request: Request): boolean {
  const url = new URL(request.url);
  return (
    url.searchParams.get("format") === "twiml" ||
    (request.headers.get("accept") ?? "").includes("text/xml")
  );
}

export async function POST(request: Request) {
  try {
    const message = parseInboundMessage(await readBody(request));
    const origin = new URL(request.url).origin;

    if (!message) {
      return NextResponse.json(
        { error: "Send a text body (text or Twilio Body) with 10–280 characters." },
        { status: 422 },
      );
    }

    const service = await getActiveReportService();
    const twiml = wantsTwiml(request);
    const language = detectLanguage(message.text);
    const reply = (body: string, status = 200) =>
      twiml
        ? new NextResponse(buildTwiml(body), {
            status,
            headers: { "Content-Type": "text/xml; charset=utf-8", ...noStore },
          })
        : NextResponse.json(
            { ok: true, channel: message.channel, reply: body },
            { status, headers: noStore },
          );

    const commandRef = trackCommandRef(message.text);
    if (commandRef) {
      const found = await service.track(commandRef);
      if (!found) {
        return reply(
          language === "sw"
            ? `CivicPulse: hakuna tiketi kwa "${commandRef}". Angalia msimbo baada ya CP-.`
            : `CivicPulse: no ticket found for "${commandRef}". Check the code after CP-.`,
          404,
        );
      }
      return reply(receiptForTrack(found, theme, origin, found.report.language));
    }

    if (message.text.trim().length < 10) {
      return reply(
        language === "sw"
          ? "CivicPulse: ongeza maelezo zaidi (angalau herufi 10) ili tuweze kuipeleka mahali sahihi."
          : "CivicPulse: add a little more detail (at least 10 characters) so we can route it.",
        422,
      );
    }

    const routing = inferRouting(message.text, theme);
    const result = await service.submit({
      categoryId: routing.categoryId ?? theme.categories[0].id,
      zoneId: routing.zoneId ?? theme.zones[0].id,
      landmark: null,
      text: message.text,
      photoDataUrl: null,
      reporterId: null,
      channel: message.channel,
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
      origin,
      language,
    );

    if (twiml) {
      return new NextResponse(buildTwiml(receipt), {
        status: 201,
        headers: { "Content-Type": "text/xml; charset=utf-8", ...noStore },
      });
    }

    return NextResponse.json(
      {
        ok: true,
        channel: message.channel,
        from: message.from,
        ref: result.report.ref,
        merged: result.merged,
        routing,
        reply: receipt,
        report: toReportView(result.report),
        outcome: result.outcome,
      },
      { status: 201, headers: noStore },
    );
  } catch (error) {
    return apiError(error);
  }
}
