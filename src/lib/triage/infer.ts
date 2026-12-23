import type { Theme } from "@/lib/theme/schema";

type InferenceTheme = Pick<Theme, "categories" | "zones">;

export type RoutingInference = {
  categoryId: string | null;
  zoneId: string | null;
  categoryMatch: string | null;
  zoneMatch: string | null;
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchKeyword(haystack: string, keywords: readonly string[]): { keyword: string | null; score: number } {
  let best: { keyword: string | null; score: number } = { keyword: null, score: 0 };
  for (const raw of keywords) {
    const keyword = raw.trim().toLowerCase();
    if (!keyword) continue;
    const pattern = new RegExp(
      `(^|[^a-z0-9])${escapeRegExp(keyword)}(?:s|es|ed|ing|ers)?([^a-z0-9]|$)`,
    );
    if (!pattern.test(haystack)) continue;
    const score = keyword.length + keyword.split(/\s+/).length * 8;
    if (score > best.score) best = { keyword: raw, score };
  }
  return best;
}

/**
 * Deterministic routing for channel-less messages (SMS). The message text is
 * matched against theme keywords so the config stays the only taxonomy source.
 */
export function inferRouting(text: string, theme: InferenceTheme): RoutingInference {
  const haystack = text.toLowerCase();

  let categoryId: string | null = null;
  let categoryMatch: string | null = null;
  let categoryScore = 0;
  for (const category of theme.categories) {
    const match = matchKeyword(haystack, category.keywords);
    if (match.score > categoryScore) {
      categoryId = category.id;
      categoryMatch = match.keyword;
      categoryScore = match.score;
    }
  }

  let zoneId: string | null = null;
  let zoneMatch: string | null = null;
  let zoneScore = 0;
  for (const zone of theme.zones) {
    const match = matchKeyword(haystack, zone.keywords);
    if (match.score > zoneScore) {
      zoneId = zone.id;
      zoneMatch = match.keyword;
      zoneScore = match.score;
    }
  }

  return { categoryId, zoneId, categoryMatch, zoneMatch };
}
