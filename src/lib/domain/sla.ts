import type { ReportStatus, Urgency } from "./constants";
import { minutesBetween } from "./time";

const MINUTE = 60_000;

export type SlaState =
  | "none"
  | "on_track"
  | "due_soon"
  | "overdue"
  | "met"
  | "late"
  | "missed";

export type SlaInfo = {
  state: SlaState;
  targetMinutes: number;
  dueAt: string;
  respondedAt: string | null;
  responseMinutes: number | null;
  minutesRemaining: number;
  overdueMinutes: number;
};

type SlaReport = {
  status: ReportStatus;
  urgency: Urgency;
  createdAt: string;
  firstResponseAt: string | null;
};

export function slaForReport(
  report: SlaReport,
  targetMinutes: number,
  now: Date = new Date(),
): SlaInfo {
  const dueAtMs = new Date(report.createdAt).getTime() + targetMinutes * MINUTE;
  const minutesRemaining = Math.round((dueAtMs - now.getTime()) / MINUTE);
  const base = {
    targetMinutes,
    dueAt: new Date(dueAtMs).toISOString(),
    respondedAt: report.firstResponseAt,
    responseMinutes: report.firstResponseAt
      ? minutesBetween(report.createdAt, report.firstResponseAt)
      : null,
    minutesRemaining,
    overdueMinutes: Math.max(0, -minutesRemaining),
  };

  if (report.status === "merged") return { ...base, state: "none" };

  if (report.firstResponseAt) {
    const met = (base.responseMinutes ?? 0) <= targetMinutes;
    if (report.status === "resolved") {
      return { ...base, state: met ? "met" : "missed" };
    }
    return { ...base, state: met ? "met" : "late" };
  }

  if (report.status === "resolved") return { ...base, state: "none" };

  if (minutesRemaining < 0) return { ...base, state: "overdue" };
  const soonWindow = Math.max(15, Math.round(targetMinutes * 0.25));
  if (minutesRemaining <= soonWindow) return { ...base, state: "due_soon" };
  return { ...base, state: "on_track" };
}

/** Open tickets past their first-response target. Claimed tickets are measured differently. */
export function isOverdue(
  report: Pick<SlaReport, "status" | "createdAt" | "firstResponseAt">,
  targetMinutes: number,
  now: Date = new Date(),
): boolean {
  if (report.status !== "open" || report.firstResponseAt) return false;
  return now.getTime() > new Date(report.createdAt).getTime() + targetMinutes * MINUTE;
}
