import { describe, expect, it } from "vitest";
import type { ReportStatus, Urgency } from "@/lib/domain/constants";
import type { Report } from "@/lib/domain/types";
import { buildTeamWorkload } from "@/lib/insights/team";
import { theme } from "@/lib/theme";

type Row = Pick<Report, "status" | "urgency" | "assignee">;

function row(status: ReportStatus, urgency: Urgency, assignee: string | null): Row {
  return { status, urgency, assignee };
}

const rows: Row[] = [
  row("open", "critical", null),
  row("open", "low", null),
  row("in_progress", "high", "Amara K."),
  row("in_progress", "critical", "Amara K."),
  row("in_progress", "medium", "Sam Unlisted"),
  row("resolved", "critical", "Diego M."),
  row("resolved", "low", "Diego M."),
  row("merged", "critical", "Amara K."),
];

describe("team workload", () => {
  it("counts active, critical, and resolved work per roster member", () => {
    const workload = buildTeamWorkload(rows, theme);
    const amara = workload.members.find((member) => member.name === "Amara K.");
    const diego = workload.members.find((member) => member.name === "Diego M.");
    const idle = workload.members.find((member) => member.name === "Amina O.");

    expect(workload.members).toHaveLength(theme.team.length);
    expect(amara).toMatchObject({ role: "Field lead", active: 2, critical: 1, resolved: 0 });
    expect(diego).toMatchObject({ active: 0, critical: 0, resolved: 2 });
    expect(idle).toMatchObject({ active: 0, critical: 0, resolved: 0 });
  });

  it("separates unassigned and off-roster work from the roster", () => {
    const workload = buildTeamWorkload(rows, theme);
    expect(workload.unassignedActive).toBe(2);
    expect(workload.unassignedCritical).toBe(1);
    expect(workload.unlistedActive).toBe(1);
    expect(workload.assignedActive).toBe(3);
  });

  it("names the busiest member and ignores merged copies", () => {
    const workload = buildTeamWorkload(rows, theme);
    expect(workload.busiest?.name).toBe("Amara K.");
    expect(workload.members.reduce((sum, member) => sum + member.active, 0)).toBe(2);

    const empty = buildTeamWorkload([row("merged", "critical", "Amara K.")], theme);
    expect(empty.busiest).toBeNull();
    expect(empty.assignedActive).toBe(0);
  });
});
