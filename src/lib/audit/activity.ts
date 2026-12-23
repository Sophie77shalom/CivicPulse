import type { ReportStatus, Urgency } from "@/lib/domain/constants";
import type { Report, TimelineEventType } from "@/lib/domain/types";

export type ActivityKind = "intake" | "response" | "resolution" | "priority" | "community";

export type ActivityEntry = {
  id: string;
  reportId: string;
  ref: string;
  title: string;
  at: string;
  type: TimelineEventType;
  kind: ActivityKind;
  actor: string | null;
  note: string | null;
  status: ReportStatus;
  urgency: Urgency;
  zoneId: string;
};

type ActivityReport = Pick<
  Report,
  "id" | "ref" | "title" | "status" | "urgency" | "zoneId" | "timeline"
>;

const KIND_BY_TYPE: Record<TimelineEventType, ActivityKind> = {
  submitted: "intake",
  triaged: "intake",
  duplicate_reported: "intake",
  claimed: "response",
  assigned: "response",
  update: "response",
  follow_up_set: "response",
  follow_up_cleared: "response",
  reopened: "response",
  resolved: "resolution",
  urgency_changed: "priority",
  verified_fixed: "community",
  verified_still: "community",
};

export function activityKind(type: TimelineEventType): ActivityKind {
  return KIND_BY_TYPE[type];
}

/** Every non-merged ticket timeline, newest first. */
export function buildActivityFeed(
  reports: readonly ActivityReport[],
  options: { limit?: number } = {},
): ActivityEntry[] {
  const entries: ActivityEntry[] = [];

  for (const report of reports) {
    if (report.status === "merged") continue;
    report.timeline.forEach((event, index) => {
      entries.push({
        id: `${report.id}:${index}`,
        reportId: report.id,
        ref: report.ref,
        title: report.title,
        at: event.at,
        type: event.type,
        kind: activityKind(event.type),
        actor: event.actor ?? null,
        note: event.note ?? null,
        status: report.status,
        urgency: report.urgency,
        zoneId: report.zoneId,
      });
    });
  }

  entries.sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime() || a.id.localeCompare(b.id),
  );
  return options.limit ? entries.slice(0, Math.max(0, options.limit)) : entries;
}

export function countActivity(entries: readonly ActivityEntry[]): Record<ActivityKind, number> {
  const counts: Record<ActivityKind, number> = {
    intake: 0,
    response: 0,
    resolution: 0,
    priority: 0,
    community: 0,
  };
  for (const entry of entries) counts[entry.kind] += 1;
  return counts;
}
