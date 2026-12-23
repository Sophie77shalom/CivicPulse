import type { Report, TriageResult } from "@/lib/domain/types";
import type { Theme } from "@/lib/theme/schema";
import {
  aiTriageSchema,
  cleanRationale,
  cleanTitle,
  requestLlmTriage,
  resolveLlmConfig,
  type FetchLike,
} from "./llm";
import { buildTriagePrompt } from "./prompt";
import { rulesTriage, type TriageInput } from "./rules";

export type TriageRunner = (input: TriageInput, candidates: Report[]) => Promise<TriageResult>;

export type TriageOptions = {
  theme: Theme;
  env?: Record<string, string | undefined>;
  fetchImpl?: FetchLike;
};

export function createTriageRunner({
  theme,
  env = process.env,
  fetchImpl = fetch,
}: TriageOptions): TriageRunner {
  const config = resolveLlmConfig(env);

  return async (input, candidates) => {
    const zoneCandidates = candidates
      .filter(
        (report) =>
          report.zoneId === input.zoneId &&
          (report.status === "open" || report.status === "in_progress"),
      )
      .slice(0, theme.ai.maxCandidates);

    const fallback = rulesTriage(theme, input, zoneCandidates);
    if (!config) return fallback;

    try {
      const payload = await requestLlmTriage(
        config,
        buildTriagePrompt(theme, input, zoneCandidates),
        fetchImpl,
      );
      const parsed = aiTriageSchema.safeParse(payload);
      if (!parsed.success) {
        console.warn("[civicpulse] AI triage returned invalid JSON shape; using rules.");
        return fallback;
      }

      const title = cleanTitle(parsed.data.title);
      const rationale = cleanRationale(parsed.data.rationale);
      if (!title || !rationale) return fallback;

      const duplicateOf =
        parsed.data.duplicateOf &&
        zoneCandidates.some((candidate) => candidate.id === parsed.data.duplicateOf)
          ? parsed.data.duplicateOf
          : null;

      return {
        title,
        urgency: parsed.data.urgency,
        rationale,
        duplicateOf,
        source: "ai",
        confidence: parsed.data.confidence,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(
        `[civicpulse] AI triage unavailable (${message}); report kept with deterministic triage.`,
      );
      return fallback;
    }
  };
}

export type { TriageInput };
export { rulesTriage, normalizeTitle, findRuleDuplicate } from "./rules";
