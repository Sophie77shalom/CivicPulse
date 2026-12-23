import { minutesBetween } from "@/lib/domain/time";
import type { Report } from "@/lib/domain/types";
import { findRecurrences } from "@/lib/insights/recurrence";
import type { Theme } from "@/lib/theme/schema";

export type DigestCount = { label: string; count: number };

export type WeeklyDigest = {
  days: number;
  start: string;
  end: string;
  submitted: number;
  previousSubmitted: number;
  changePercent: number | null;
  neighbors: number;
  resolved: number;
  resolutionRate: number;
  criticalOpen: number;
  recurring: number;
  avgResolutionMinutes: number | null;
  responseSla: { total: number; met: number; missed: number; rate: number | null };
  topCategory: DigestCount | null;
  topZone: DigestCount | null;
  resolvedTickets: Report[];
  attention: Report[];
};

const DAY = 24 * 60 * 60 * 1000;

function topCount(
  reports: readonly Report[],
  pick: (report: Report) => string,
  label: (id: string) => string,
): DigestCount | null {
  const counts = new Map<string, number>();
  for (const report of reports) {
    const id = pick(report);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  let best: DigestCount | null = null;
  for (const [id, count] of counts) {
    if (!best || count > best.count) best = { label: label(id), count };
  }
  return best;
}

export function buildWeeklyDigest(
  reports: readonly Report[],
  theme: Pick<Theme, "zones" | "categories" | "urgency">,
  now: Date,
  days = 7,
): WeeklyDigest {
  const visible = reports.filter((report) => report.status !== "merged");
  const endMs = now.getTime();
  const startMs = endMs - days * DAY;
  const previousStartMs = startMs - days * DAY;
  const at = (value: string | null): number | null =>
    value ? new Date(value).getTime() : null;

  const submittedTickets = visible.filter((report) => {
    const created = at(report.createdAt);
    return created !== null && created >= startMs && created <= endMs;
  });
  const previousSubmitted = visible.filter((report) => {
    const created = at(report.createdAt);
    return created !== null && created >= previousStartMs && created < startMs;
  }).length;
  const resolvedTickets = visible
    .filter((report) => {
      const resolved = at(report.resolvedAt);
      return resolved !== null && resolved >= startMs && resolved <= endMs;
    })
    .sort(
      (a, b) =>
        new Date(b.resolvedAt as string).getTime() -
        new Date(a.resolvedAt as string).getTime(),
    );

  const responseTimes = resolvedTickets
    .filter((report) => report.resolvedAt)
    .map((report) => minutesBetween(report.createdAt, report.resolvedAt as string));

  const responded = resolvedTickets.filter((report) => report.firstResponseAt);
  const metTarget = responded.filter(
    (report) =>
      minutesBetween(report.createdAt, report.firstResponseAt as string) <=
      theme.urgency[report.urgency].responseMinutes,
  ).length;

  const categoryLabel = (id: string) =>
    theme.categories.find((category) => category.id === id)?.label ?? id;
  const zoneLabel = (id: string) =>
    theme.zones.find((zone) => zone.id === id)?.label ?? id;

  const attention = visible
    .filter((report) => report.status === "open" || report.status === "in_progress")
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .slice(0, 4);

  return {
    days,
    start: new Date(startMs).toISOString(),
    end: new Date(endMs).toISOString(),
    submitted: submittedTickets.length,
    previousSubmitted,
    changePercent:
      previousSubmitted === 0
        ? null
        : Math.round(((submittedTickets.length - previousSubmitted) / previousSubmitted) * 100),
    neighbors: submittedTickets.reduce((sum, report) => sum + report.reportCount, 0),
    resolved: resolvedTickets.length,
    resolutionRate: submittedTickets.length
      ? Math.round((resolvedTickets.length / submittedTickets.length) * 100)
      : 0,
    criticalOpen: visible.filter(
      (report) => report.status !== "resolved" && report.urgency === "critical",
    ).length,
    recurring: findRecurrences(visible).size,
    avgResolutionMinutes: responseTimes.length
      ? Math.round(responseTimes.reduce((sum, value) => sum + value, 0) / responseTimes.length)
      : null,
    responseSla: {
      total: responded.length,
      met: metTarget,
      missed: responded.length - metTarget,
      rate: responded.length ? Math.round((metTarget / responded.length) * 100) : null,
    },
    topCategory: topCount(submittedTickets, (report) => report.categoryId, categoryLabel),
    topZone: topCount(submittedTickets, (report) => report.zoneId, zoneLabel),
    resolvedTickets,
    attention,
  };
}
