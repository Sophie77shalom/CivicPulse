import {
  daysUntilDate,
  followUpState,
  type FollowUpState,
} from "@/lib/domain/follow-up";
import type { Report } from "@/lib/domain/types";

type FollowUpReport = Pick<
  Report,
  "id" | "ref" | "title" | "status" | "urgency" | "zoneId" | "assignee" | "followUpOn"
>;

export type FollowUpRow = {
  id: string;
  ref: string;
  title: string;
  urgency: Report["urgency"];
  zoneId: string;
  assignee: string | null;
  followUpOn: string;
  state: FollowUpState;
  daysUntil: number;
};

export type FollowUpSummary = {
  rows: FollowUpRow[];
  overdue: number;
  today: number;
  upcoming: number;
  next: FollowUpRow | null;
};

export function buildFollowUps(
  reports: readonly FollowUpReport[],
  now: Date,
): FollowUpSummary {
  const rows: FollowUpRow[] = reports
    .filter(
      (report) =>
        report.followUpOn !== null &&
        report.status !== "merged" &&
        report.status !== "resolved",
    )
    .map((report) => ({
      id: report.id,
      ref: report.ref,
      title: report.title,
      urgency: report.urgency,
      zoneId: report.zoneId,
      assignee: report.assignee,
      followUpOn: report.followUpOn as string,
      state: followUpState(report.followUpOn as string, now),
      daysUntil: daysUntilDate(report.followUpOn as string, now),
    }))
    .sort((a, b) => a.daysUntil - b.daysUntil || a.followUpOn.localeCompare(b.followUpOn));

  return {
    rows,
    overdue: rows.filter((row) => row.state === "overdue").length,
    today: rows.filter((row) => row.state === "today").length,
    upcoming: rows.filter((row) => row.state === "upcoming").length,
    next: rows[0] ?? null,
  };
}
