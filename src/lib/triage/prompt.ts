import type { Report } from "@/lib/domain/types";
import type { Theme } from "@/lib/theme/schema";
import type { TriageInput } from "./rules";

export function buildTriagePrompt(
  theme: Theme,
  input: TriageInput,
  candidates: readonly Report[],
): { system: string; user: string } {
  const category = theme.categories.find((item) => item.id === input.categoryId);
  const zone = theme.zones.find((item) => item.id === input.zoneId);

  const system = [
    theme.ai.persona,
    "",
    "CivicPulse rules:",
    `- Titles: ${theme.ai.normalizationGuide}`,
    `- Urgency: ${theme.ai.urgencyGuide}`,
    `- Deduplication: ${theme.ai.dedupeGuide}`,
    "- Rationale: exactly one sentence, max 160 characters, cite the concrete evidence.",
    "",
    "Respond with ONLY a JSON object in this shape:",
    '{"title": string, "urgency": "critical" | "high" | "medium" | "low", "rationale": string, "duplicateOf": string | null, "confidence": number}',
    "- duplicateOf must be an id copied exactly from the candidate list, or null.",
    "- confidence is a number from 0 to 1.",
  ].join("\n");

  const categoryLines = theme.categories
    .map((item) => `- ${item.id}: ${item.label} — ${item.description}`)
    .join("\n");

  const candidateLines = candidates.length
    ? candidates
        .map(
          (report) =>
            `- id: ${report.id} | ref: ${report.ref} | ${report.categoryId} | ${report.title} | "${report.rawText}" | landmark: ${report.landmark ?? "none"} | status: ${report.status}`,
        )
        .join("\n")
    : "No open reports in this zone.";

  const user = [
    "Category taxonomy:",
    categoryLines,
    "",
    "New report:",
    `- category: ${input.categoryId}${category ? ` (${category.label})` : ""}`,
    `- zone: ${input.zoneId}${zone ? ` (${zone.label})` : ""}`,
    `- landmark: ${input.landmark || "not given"}`,
    `- text: ${JSON.stringify(input.text)}`,
    "",
    "Open or in-progress reports in the same zone (possible duplicates):",
    candidateLines,
    "",
    "Return the JSON object now.",
  ].join("\n");

  return { system, user };
}
