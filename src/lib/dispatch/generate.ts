import { z } from "zod";
import type { Report } from "@/lib/domain/types";
import type { Theme } from "@/lib/theme/schema";
import {
  requestLlmJson,
  resolveLlmConfig,
  type FetchLike,
} from "@/lib/triage/llm";
import { buildDispatchPacket, type DispatchPacket } from "./packet";

export type DispatchOptions = {
  env?: Record<string, string | undefined>;
  fetchImpl?: FetchLike;
  now?: Date;
};

const packetSchema = z.object({
  agency: z.string().min(60).max(4000),
  volunteer: z.string().min(40).max(2000),
});

function buildPrompt(report: Report, theme: Theme, peak: DispatchPacket) {
  const zone =
    theme.zones.find((item) => item.id === report.zoneId)?.label ?? report.zoneId;
  const category =
    theme.categories.find((item) => item.id === report.categoryId)?.label ??
    report.categoryId;

  return {
    system: [
      "You write two dispatch outputs for a neighborhood civic response team.",
      "Use only the facts in the ticket. Never invent a crew, a phone number, a deadline or a contact.",
      "agency: a formal incident brief ready to paste into a municipal portal or utility email. Plain text, 6 to 12 short lines, with priority, location, evidence and one requested action.",
      "volunteer: a 3-bullet micro-brief for a WhatsApp or Telegram group. Say how many volunteers, what to bring, the safe action, and one explicit safety line.",
      "Respond with ONLY JSON: {\"agency\": string, \"volunteer\": string}",
    ].join("\n"),
    user: [
      `Ticket: ${report.ref}`,
      `Headline: ${report.title}`,
      `Urgency: ${theme.urgency[report.urgency].label} (${theme.urgency[report.urgency].responseTarget})`,
      `Category: ${category}`,
      `Zone: ${zone}`,
      `Landmark: ${report.landmark ?? "not given"}`,
      `Neighbors reporting: ${report.reportCount}`,
      `Language of original: ${report.language}`,
      `Original words: ${JSON.stringify(report.rawText)}`,
      `Rationale: ${report.urgencyRationale}`,
      `Photo attached: ${report.photoDataUrl ? "yes" : "no"}`,
      `Draft agency brief for reference: ${JSON.stringify(peak.agencyBody)}`,
      `Draft volunteer brief for reference: ${JSON.stringify(peak.volunteerBrief)}`,
      "Return the JSON object now.",
    ].join("\n"),
  };
}

/**
 * Builds a dispatch packet. The deterministic packet ships immediately; if a
 * model is configured it rewrites both outputs, and any failure keeps the draft.
 */
export async function generateDispatchPacket(
  report: Report,
  theme: Theme,
  options: DispatchOptions = {},
): Promise<DispatchPacket> {
  const now = options.now ?? new Date();
  const fallback = buildDispatchPacket(report, theme, now);
  const config = resolveLlmConfig(options.env ?? process.env);
  if (!config) return fallback;

  try {
    const payload = await requestLlmJson(
      config,
      buildPrompt(report, theme, fallback),
      options.fetchImpl ?? fetch,
      900,
    );
    const parsed = packetSchema.safeParse(payload);
    if (!parsed.success) {
      console.warn("[civicpulse] Dispatch packet returned an invalid shape; using the template.");
      return fallback;
    }
    return {
      ...fallback,
      agencyBody: parsed.data.agency.trim(),
      volunteerBrief: parsed.data.volunteer.trim(),
      source: "ai",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(
      `[civicpulse] Dispatch AI unavailable (${message}); packet kept template-based.`,
    );
    return fallback;
  }
}
