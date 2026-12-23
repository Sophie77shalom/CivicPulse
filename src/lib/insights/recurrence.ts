import type { Report } from "@/lib/domain/types";

const DAY_MS = 86_400_000;
const DEFAULT_WINDOW_DAYS = 60;

export type RecurrenceReport = Pick<
  Report,
  | "id"
  | "ref"
  | "title"
  | "status"
  | "zoneId"
  | "categoryId"
  | "createdAt"
  | "resolvedAt"
  | "resolutionNote"
>;

export type PriorFix = {
  id: string;
  ref: string;
  title: string;
  resolvedAt: string;
  resolutionNote: string | null;
};

export type RecurrenceInfo = {
  count: number;
  priorFixes: PriorFix[];
  firstFixedAt: string;
  lastFixedAt: string;
  /** Days between the last fix and the new report. */
  daysSinceLastFix: number;
  /** Days between the first and last fix in the streak. */
  spanDays: number;
};

export type RecurrenceOptions = { windowDays?: number };

type ResolvedReport = RecurrenceReport & { resolvedAt: string };

function daysBetween(earlierIso: string, laterIso: string): number {
  return Math.max(0, Math.floor((new Date(laterIso).getTime() - new Date(earlierIso).getTime()) / DAY_MS));
}

/**
 * Finds active tickets that repeat an earlier fix in the same zone and category.
 * A prior fix only counts when it was closed before the new report arrived.
 */
export function findRecurrences(
  reports: readonly RecurrenceReport[],
  options: RecurrenceOptions = {},
): Map<string, RecurrenceInfo> {
  const windowDays = options.windowDays ?? DEFAULT_WINDOW_DAYS;
  const resolved = reports.filter(
    (report): report is ResolvedReport => report.status === "resolved" && Boolean(report.resolvedAt),
  );

  const result = new Map<string, RecurrenceInfo>();

  for (const report of reports) {
    if (report.status !== "open" && report.status !== "in_progress") continue;
    const createdAtMs = new Date(report.createdAt).getTime();
    if (Number.isNaN(createdAtMs)) continue;
    const cutoffMs = createdAtMs - windowDays * DAY_MS;

    const prior = resolved
      .filter(
        (fix) =>
          fix.zoneId === report.zoneId &&
          fix.categoryId === report.categoryId &&
          new Date(fix.resolvedAt).getTime() < createdAtMs &&
          new Date(fix.resolvedAt).getTime() >= cutoffMs,
      )
      .sort(
        (a, b) => new Date(b.resolvedAt).getTime() - new Date(a.resolvedAt).getTime(),
      );

    if (prior.length === 0) continue;

    const last = prior[0];
    const first = prior[prior.length - 1];
    result.set(report.id, {
      count: prior.length,
      priorFixes: prior.map((fix) => ({
        id: fix.id,
        ref: fix.ref,
        title: fix.title,
        resolvedAt: fix.resolvedAt,
        resolutionNote: fix.resolutionNote,
      })),
      firstFixedAt: first.resolvedAt,
      lastFixedAt: last.resolvedAt,
      daysSinceLastFix: daysBetween(last.resolvedAt, report.createdAt),
      spanDays: daysBetween(first.resolvedAt, last.resolvedAt),
    });
  }

  return result;
}
