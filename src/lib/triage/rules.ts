import type { Urgency } from "@/lib/domain/constants";
import type { Report, ReportInput, TriageResult } from "@/lib/domain/types";
import type { Theme } from "@/lib/theme/schema";
import { tokenSimilarity } from "./similarity";

export type TriageInput = Pick<ReportInput, "text" | "categoryId" | "zoneId" | "landmark">;

export function normalizeTitle(raw: string, maxLength = 90): string {
  const collapsed = raw.replace(/\s+/g, " ").trim();
  const stripped = collapsed.replace(/^(?:please\s+|hey\s+|there(?:'s| is)\s+|can someone\s+)/i, "");
  if (!stripped) return "Untitled report";

  const sentence = stripped.charAt(0).toUpperCase() + stripped.slice(1);
  const noTrailing = sentence.replace(/[.!?;,\s]+$/u, "");
  if (noTrailing.length <= maxLength) return noTrailing;
  const cut = noTrailing.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function findKeyword(haystack: string, keywords: readonly string[]): string | null {
  for (const keyword of keywords) {
    if (haystack.includes(keyword.toLowerCase())) return keyword;
  }
  return null;
}

export function ruleUrgency(
  theme: Theme,
  input: TriageInput,
): { urgency: Urgency; rationale: string; matched: string | null } {
  const haystack = `${input.text} ${input.landmark ?? ""}`.toLowerCase();
  const category = theme.categories.find((item) => item.id === input.categoryId);
  const scope = category ? category.label.toLowerCase() : "community";

  const critical = findKeyword(haystack, theme.rules.criticalKeywords);
  if (critical) {
    return {
      urgency: "critical",
      rationale: `Life-safety signal “${critical}” in a ${scope} report calls for an immediate response.`,
      matched: critical,
    };
  }

  const high = findKeyword(haystack, theme.rules.highKeywords);
  if (high) {
    return {
      urgency: "high",
      rationale: `“${high}” signals a serious disruption in this ${scope} report; respond the same day.`,
      matched: high,
    };
  }

  const low = findKeyword(haystack, theme.rules.lowKeywords);
  if (low) {
    return {
      urgency: "low",
      rationale: `Only a routine-nuisance signal “${low}” was detected, so this can be scheduled with normal cleanup.`,
      matched: low,
    };
  }

  return {
    urgency: "medium",
    rationale: "No severe risk signals were detected, so this queues for standard coordinator review.",
    matched: null,
  };
}

/** Conservative lexical dedupe used whenever the AI is unavailable or returns no match. */
export function findRuleDuplicate(
  theme: Theme,
  input: TriageInput,
  candidates: readonly Report[],
): { report: Report; score: number } | null {
  const inputText = `${input.text} ${input.landmark ?? ""}`;
  let best: { report: Report; score: number } | null = null;

  for (const candidate of candidates) {
    if (candidate.categoryId !== input.categoryId) continue;
    if (candidate.zoneId !== input.zoneId) continue;
    if (candidate.status !== "open" && candidate.status !== "in_progress") continue;

    const score = tokenSimilarity(
      inputText,
      `${candidate.rawText} ${candidate.landmark ?? ""}`,
    );
    if (score >= theme.rules.duplicateThreshold && (!best || score > best.score)) {
      best = { report: candidate, score };
    }
  }

  return best;
}

export function rulesTriage(
  theme: Theme,
  input: TriageInput,
  candidates: readonly Report[] = [],
): TriageResult {
  const { urgency, rationale } = ruleUrgency(theme, input);
  const duplicate = findRuleDuplicate(theme, input, candidates);
  return {
    title: normalizeTitle(input.text),
    urgency,
    rationale,
    duplicateOf: duplicate?.report.id ?? null,
    source: "rules",
  };
}
