import type { Report } from "@/lib/domain/types";
import type { Theme } from "@/lib/theme/schema";

type TeamTheme = Pick<Theme, "team">;

type WorkloadReport = Pick<Report, "status" | "urgency" | "assignee">;

export type TeamMemberLoad = {
  name: string;
  role: string;
  active: number;
  critical: number;
  resolved: number;
};

export type TeamWorkload = {
  members: TeamMemberLoad[];
  unassignedActive: number;
  unassignedCritical: number;
  unlistedActive: number;
  assignedActive: number;
  busiest: TeamMemberLoad | null;
};

export function buildTeamWorkload(
  reports: readonly WorkloadReport[],
  theme: TeamTheme,
): TeamWorkload {
  const visible = reports.filter((report) => report.status !== "merged");
  const active = visible.filter(
    (report) => report.status === "open" || report.status === "in_progress",
  );
  const resolved = visible.filter((report) => report.status === "resolved");

  const rosterNames = new Set(theme.team.map((member) => member.name));

  const members: TeamMemberLoad[] = theme.team.map((member) => {
    const mine = active.filter((report) => report.assignee === member.name);
    return {
      name: member.name,
      role: member.role,
      active: mine.length,
      critical: mine.filter((report) => report.urgency === "critical").length,
      resolved: resolved.filter((report) => report.assignee === member.name).length,
    };
  });

  const unassigned = active.filter((report) => !report.assignee);
  const unlisted = active.filter(
    (report) => report.assignee !== null && !rosterNames.has(report.assignee),
  );

  const busiest =
    members
      .filter((member) => member.active > 0)
      .sort((a, b) => b.active - a.active || b.critical - a.critical)[0] ?? null;

  return {
    members,
    unassignedActive: unassigned.length,
    unassignedCritical: unassigned.filter((report) => report.urgency === "critical").length,
    unlistedActive: unlisted.length,
    assignedActive: active.length - unassigned.length,
    busiest,
  };
}
