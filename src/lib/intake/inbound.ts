import type { ReportChannel, ReportStatus, Urgency } from "@/lib/domain/constants";
import type { TrackResult } from "@/lib/domain/types";
import type { Theme } from "@/lib/theme/schema";

export type InboundMessage = {
  text: string;
  from: string | null;
  channel: ReportChannel;
};

const SWAHILI_HINTS =
  /\b(maji|mtaro|mifereji|barabara|daraja|taka|uchafu|shule|soko|maktaba|kituo|waya|umeme|moto|gesi|imejaa|imevunjika|hakuna|yanapita|watu|msaada|haraka)\b/i;

/** Cheap language hint so the board can preserve the original wording. */
export function detectLanguage(text: string): "sw" | "en" {
  return SWAHILI_HINTS.test(text) ? "sw" : "en";
}

const STATUS_LABEL: Record<ReportStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
  merged: "Grouped",
};

const STATUS_LABEL_SW: Record<ReportStatus, string> = {
  open: "wazi",
  in_progress: "inaendelea",
  resolved: "imetatuliwa",
  merged: "imeunganishwa",
};

const URGENCY_LABEL_SW: Record<Urgency, string> = {
  critical: "hatari kubwa",
  high: "juu",
  medium: "kati",
  low: "chini",
};

export type ReceiptLanguage = "en" | "sw";

function urgencyLabel(theme: Theme, urgency: Urgency, language: ReceiptLanguage): string {
  return language === "sw" ? URGENCY_LABEL_SW[urgency] : theme.urgency[urgency].label;
}

function textValue(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Accepts a simple JSON body or the form fields Twilio and WhatsApp gateways post. */
export function parseInboundMessage(body: unknown): InboundMessage | null {
  if (!body || typeof body !== "object") return null;
  const data = body as Record<string, unknown>;
  const text = textValue(data.text) ?? textValue(data.Body) ?? textValue(data.body);
  if (!text) return null;
  const channel = data.channel === "whatsapp" ? "whatsapp" : "sms";
  return {
    text: text.slice(0, 280),
    from: textValue(data.from) ?? textValue(data.From) ?? null,
    channel,
  };
}

export function trackCommandRef(text: string): string | null {
  const match = /^\s*(?:track|status)\s+(.+)$/i.exec(text);
  return match ? match[1].trim() : null;
}

function trackLink(origin: string, ref: string): string {
  return `${origin.replace(/\/$/, "")}/track?ref=${encodeURIComponent(ref)}`;
}

export function receiptForSubmitted(
  result: { ref: string; urgency: Urgency; merged: boolean; reportCount: number },
  theme: Theme,
  origin: string,
  language: ReceiptLanguage = "en",
): string {
  if (language === "sw") {
    const urgency = urgencyLabel(theme, result.urgency, language);
    const neighborLine = result.merged
      ? `Imeongezwa kwenye tiketi iliyo wazi; wananchi ${result.reportCount} wameripoti.`
      : "Mratibu anaiona kwenye ubao sasa.";
    return [
      `CivicPulse: ${result.ref} imepokelewa (${urgency}).`,
      neighborLine,
      `Fuatilia: ${trackLink(origin, result.ref)}`,
      `Jibu TRACK ${result.ref} kupata taarifa.`,
    ].join(" ");
  }
  const urgency = theme.urgency[result.urgency].label;
  const neighborLine = result.merged
    ? `Added to an open ticket with ${result.reportCount} neighbors reporting.`
    : "A coordinator sees it on the board now.";
  return [
    `CivicPulse: ${result.ref} logged (${urgency}).`,
    neighborLine,
    `Track: ${trackLink(origin, result.ref)}`,
    `Reply TRACK ${result.ref} for updates.`,
  ].join(" ");
}

export function receiptForTrack(
  found: TrackResult,
  theme: Theme,
  origin: string,
  language: ReceiptLanguage = "en",
): string {
  const { report } = found;
  const urgency = urgencyLabel(theme, report.urgency, language);
  if (report.status === "resolved") {
    if (language === "sw") {
      return [
        `CivicPulse: ${report.ref} imetatuliwa (${urgency}).`,
        report.resolutionNote ? `Maelezo: ${report.resolutionNote}` : "",
        `Ushahidi na historia: ${trackLink(origin, report.ref)}`,
      ]
        .filter(Boolean)
        .join(" ");
    }
    return [
      `CivicPulse: ${report.ref} is resolved (${urgency}).`,
      report.resolutionNote ? `Note: ${report.resolutionNote}` : "",
      `Proof and history: ${trackLink(origin, report.ref)}`,
    ]
      .filter(Boolean)
      .join(" ");
  }
  if (language === "sw") {
    return [
      `CivicPulse: ${report.ref} iko ${STATUS_LABEL_SW[report.status]} (${urgency}).`,
      `Wananchi ${report.reportCount} wameripoti.`,
      `Fuatilia: ${trackLink(origin, report.ref)}`,
    ].join(" ");
  }
  return [
    `CivicPulse: ${report.ref} is ${STATUS_LABEL[report.status].toLowerCase()} (${urgency}).`,
    `${report.reportCount} ${report.reportCount === 1 ? "neighbor" : "neighbors"} reporting.`,
    `Track: ${trackLink(origin, report.ref)}`,
  ].join(" ");
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildTwiml(message: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(message)}</Message></Response>`;
}
