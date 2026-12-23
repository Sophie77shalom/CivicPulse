import { URGENCY_WEIGHT } from "./constants";
import type { Report } from "./types";

const STATUS_RANK = {
  open: 0,
  in_progress: 1,
  resolved: 2,
  merged: 3,
} as const;

/** Urgency multiplied by community weight, capped so one noisy cluster cannot dominate forever. */
export function priorityScore(report: Pick<Report, "urgency" | "reportCount">): number {
  return URGENCY_WEIGHT[report.urgency] * (1 + Math.min(Math.max(report.reportCount, 1), 20));
}

type BoardSortable = Pick<Report, "urgency" | "reportCount" | "status" | "createdAt"> & {
  lastStillAt?: string | null;
};

function stillTime(report: { lastStillAt?: string | null }): number {
  return report.lastStillAt ? new Date(report.lastStillAt).getTime() : 0;
}

export function sortForBoard<T extends BoardSortable>(reports: readonly T[]): T[] {
  return reports
    .filter((report) => report.status !== "merged")
    .slice()
    .sort((a, b) => {
      return (
        STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
        priorityScore(b) - priorityScore(a) ||
        stillTime(b) - stillTime(a) ||
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    });
}
