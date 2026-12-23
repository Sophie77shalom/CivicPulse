import { isOverdue } from "@/lib/domain/sla";
import type { Report } from "@/lib/domain/types";
import type { Theme } from "@/lib/theme/schema";

const DAY = 86_400_000;

export type DailyVolume = {
  date: string;
  submitted: number;
  resolved: number;
};

/** UTC calendar buckets, oldest first. */
export function buildDailyVolume(
  reports: readonly Report[],
  now: Date = new Date(),
  days = 7,
): DailyVolume[] {
  const span = Math.max(1, Math.floor(days));
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const buckets: DailyVolume[] = [];

  for (let offset = span - 1; offset >= 0; offset -= 1) {
    buckets.push({
      date: new Date(today - offset * DAY).toISOString().slice(0, 10),
      submitted: 0,
      resolved: 0,
    });
  }

  const index = new Map(buckets.map((bucket, position) => [bucket.date, position]));
  for (const report of reports) {
    if (report.status === "merged") continue;
    const submittedAt = index.get(report.createdAt.slice(0, 10));
    if (submittedAt !== undefined) buckets[submittedAt].submitted += 1;
    if (report.resolvedAt) {
      const resolvedAt = index.get(report.resolvedAt.slice(0, 10));
      if (resolvedAt !== undefined) buckets[resolvedAt].resolved += 1;
    }
  }

  return buckets;
}

export type BriefingKind = "close" | "escalate" | "assign" | "respond";

export type BriefingAction = {
  reportId: string;
  ref: string;
  title: string;
  kind: BriefingKind;
  reason: string;
};

export type ShiftBriefing = {
  active: number;
  headline: string;
  actions: BriefingAction[];
};

/** At most three concrete next moves, de-duplicated across categories. */
export function buildShiftBriefing(
  reports: readonly Report[],
  theme: Pick<Theme, "urgency">,
  now: Date = new Date(),
): ShiftBriefing {
  const active = reports.filter(
    (report) => report.status === "open" || report.status === "in_progress",
  );

  const ready = active.filter((report) => Boolean(report.communityVerifiedAt));
  const overdue = active.filter((report) =>
    isOverdue(report, theme.urgency[report.urgency].responseMinutes, now),
  );
  const criticalOverdue = overdue.filter((report) => report.urgency === "critical");
  const unassigned = active.filter(
    (report) =>
      report.status === "open" &&
      !report.assignee &&
      (report.urgency === "critical" || report.urgency === "high"),
  );

  const actions: BriefingAction[] = [];
  const seen = new Set<string>();

  const queue = (
    list: readonly Report[],
    kind: BriefingKind,
    reason: string,
  ): void => {
    for (const report of list) {
      if (actions.length >= 3) return;
      if (seen.has(report.id)) continue;
      seen.add(report.id);
      actions.push({
        reportId: report.id,
        ref: report.ref,
        title: report.title,
        kind,
        reason,
      });
    }
  };

  queue(ready, "close", "Neighbors confirmed the fix — resolve it with proof.");
  queue(
    criticalOverdue,
    "escalate",
    "Critical and past the response target — escalate or dispatch now.",
  );
  queue(unassigned, "assign", "High priority with no owner — claim it for this shift.");
  queue(overdue, "respond", "Open past its first-response target — make contact today.");

  const parts: string[] = [];
  if (active.length === 0) parts.push("The queue is clear");
  if (ready.length > 0) {
    parts.push(`${ready.length} ready to close${ready.length === 1 ? "" : "s"}`);
  }
  if (overdue.length > 0) parts.push(`${overdue.length} past response target`);
  if (unassigned.length > 0) {
    parts.push(`${unassigned.length} unassigned high-priority`);
  }
  if (parts.length === 0) {
    parts.push(`${active.length} active ${active.length === 1 ? "ticket" : "tickets"} on track`);
  }

  return {
    active: active.length,
    headline: parts.slice(0, 3).join(" · "),
    actions,
  };
}
