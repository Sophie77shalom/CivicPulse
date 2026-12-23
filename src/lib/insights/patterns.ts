import { URGENCY_WEIGHT, type Urgency } from "@/lib/domain/constants";
import type { Report } from "@/lib/domain/types";
import type { Theme } from "@/lib/theme/schema";

export type PatternReport = Pick<
  Report,
  "zoneId" | "categoryId" | "status" | "createdAt" | "ref" | "urgency" | "title"
>;

export type PatternAlert = {
  id: string;
  zoneId: string;
  zoneLabel: string;
  categoryId: string;
  categoryLabel: string;
  count: number;
  refs: string[];
  urgency: Urgency;
  windowHours: number;
  headline: string;
  recommendation: string;
};

const RECOMMENDATIONS: Record<string, string> = {
  infrastructure:
    "Batch one drainage, road and lighting crew for a single sweep before the next rainfall.",
  safety:
    "Ask the utility or fire service to inspect the cluster together before nightfall.",
  supplies:
    "Stage one coordinated resupply run instead of sending separate deliveries.",
  accessibility:
    "Send one access audit team to reopen every step-free route in the cluster.",
  environment:
    "Schedule one sanitation sweep across the cluster and add a bin at the hotspot.",
};

function recommend(categoryId: string): string {
  return (
    RECOMMENDATIONS[categoryId] ??
    "Group these tickets into one dispatch so a crew can clear the cluster in a single visit."
  );
}

function highestUrgency(reports: readonly PatternReport[]): Urgency {
  return reports.reduce<Urgency>(
    (best, report) =>
      URGENCY_WEIGHT[report.urgency] > URGENCY_WEIGHT[best] ? report.urgency : best,
    "low",
  );
}

/** Flags clusters of open tickets sharing a zone and category inside a rolling window. */
export function findPatterns(
  reports: readonly PatternReport[],
  theme: Pick<Theme, "zones" | "categories">,
  now: Date = new Date(),
  windowHours = 48,
): PatternAlert[] {
  const cutoff = now.getTime() - windowHours * 3_600_000;
  const groups = new Map<string, PatternReport[]>();

  for (const report of reports) {
    if (report.status !== "open" && report.status !== "in_progress") continue;
    if (new Date(report.createdAt).getTime() < cutoff) continue;
    const key = `${report.zoneId}::${report.categoryId}`;
    const group = groups.get(key);
    if (group) group.push(report);
    else groups.set(key, [report]);
  }

  const alerts: PatternAlert[] = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const { zoneId, categoryId } = group[0];
    const zoneLabel = theme.zones.find((zone) => zone.id === zoneId)?.label ?? zoneId;
    const categoryLabel =
      theme.categories.find((category) => category.id === categoryId)?.label ?? categoryId;
    const urgency = highestUrgency(group);
    alerts.push({
      id: `${zoneId}-${categoryId}`,
      zoneId,
      zoneLabel,
      categoryId,
      categoryLabel,
      count: group.length,
      refs: group.map((report) => report.ref).sort(),
      urgency,
      windowHours,
      headline: `${group.length} ${categoryLabel.toLowerCase()} reports in ${zoneLabel} within ${windowHours}h`,
      recommendation: recommend(categoryId),
    });
  }

  return alerts.sort(
    (a, b) =>
      b.count - a.count ||
      URGENCY_WEIGHT[b.urgency] - URGENCY_WEIGHT[a.urgency] ||
      a.zoneLabel.localeCompare(b.zoneLabel),
  );
}
