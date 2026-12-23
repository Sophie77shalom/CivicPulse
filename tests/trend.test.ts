import { describe, expect, it } from "vitest";
import { theme } from "@/lib/theme";
import { buildDailyVolume, buildShiftBriefing } from "@/lib/insights/trend";
import { makeReport } from "./helpers";

const NOW = new Date("2026-11-21T12:00:00.000Z");

describe("daily volume", () => {
  it("buckets submissions and closures by UTC day", () => {
    const reports = [
      makeReport({ id: "today", createdAt: "2026-11-21T08:00:00.000Z" }),
      makeReport({
        id: "older",
        createdAt: "2026-11-19T08:00:00.000Z",
        status: "resolved",
        resolvedAt: "2026-11-20T09:00:00.000Z",
      }),
      makeReport({
        id: "merged",
        createdAt: "2026-11-21T09:00:00.000Z",
        status: "merged",
      }),
      makeReport({ id: "stale", createdAt: "2026-10-01T09:00:00.000Z" }),
    ];

    const volume = buildDailyVolume(reports, NOW, 7);
    expect(volume).toHaveLength(7);
    expect(volume[0].date).toBe("2026-11-15");
    expect(volume[6].date).toBe("2026-11-21");
    expect(volume.find((day) => day.date === "2026-11-21")?.submitted).toBe(1);
    expect(volume.find((day) => day.date === "2026-11-19")?.submitted).toBe(1);
    expect(volume.find((day) => day.date === "2026-11-20")?.resolved).toBe(1);
    expect(volume.reduce((sum, day) => sum + day.submitted, 0)).toBe(2);
  });

  it("supports shorter windows", () => {
    const volume = buildDailyVolume([], NOW, 3);
    expect(volume.map((day) => day.date)).toEqual([
      "2026-11-19",
      "2026-11-20",
      "2026-11-21",
    ]);
  });
});

describe("shift briefing", () => {
  const ready = makeReport({
    id: "ready",
    ref: "CP-4001",
    title: "Ramp repaired",
    status: "in_progress",
    urgency: "high",
    createdAt: "2026-11-20T12:00:00.000Z",
    firstResponseAt: "2026-11-20T13:00:00.000Z",
    communityVerifiedAt: "2026-11-21T11:00:00.000Z",
    assignee: "Amina",
  });
  const critical = makeReport({
    id: "critical",
    ref: "CP-4002",
    title: "Live wire",
    status: "open",
    urgency: "critical",
    createdAt: "2026-11-21T09:00:00.000Z",
  });
  const unassigned = makeReport({
    id: "unassigned",
    ref: "CP-4003",
    title: "Blocked clinic entrance",
    status: "open",
    urgency: "high",
    createdAt: "2026-11-21T11:50:00.000Z",
  });
  const aging = makeReport({
    id: "aging",
    ref: "CP-4004",
    title: "Streetlight out",
    status: "open",
    urgency: "medium",
    createdAt: "2026-11-16T12:00:00.000Z",
  });

  it("orders concrete next moves and caps at three", () => {
    const briefing = buildShiftBriefing([ready, critical, unassigned, aging], theme, NOW);
    expect(briefing.active).toBe(4);
    expect(briefing.actions.map((action) => action.kind)).toEqual([
      "close",
      "escalate",
      "assign",
    ]);
    expect(briefing.actions.map((action) => action.ref)).toEqual([
      "CP-4001",
      "CP-4002",
      "CP-4003",
    ]);
    expect(briefing.headline).toContain("1 ready to close");
    expect(briefing.headline).toContain("2 past response target");
    expect(briefing.headline).toContain("2 unassigned high-priority");
  });

  it("does not repeat a ticket across briefing categories", () => {
    const urgent = makeReport({
      id: "urgent",
      ref: "CP-4005",
      title: "Gas leak",
      status: "open",
      urgency: "critical",
      createdAt: "2026-11-21T08:00:00.000Z",
    });
    const briefing = buildShiftBriefing([urgent], theme, NOW);
    expect(briefing.actions).toHaveLength(1);
    expect(briefing.actions[0].kind).toBe("escalate");
  });

  it("reports a clear or on-track queue", () => {
    expect(buildShiftBriefing([], theme, NOW).headline).toBe("The queue is clear");
    const fresh = makeReport({ status: "open", urgency: "medium", createdAt: NOW.toISOString() });
    const briefing = buildShiftBriefing([fresh], theme, NOW);
    expect(briefing.actions).toEqual([]);
    expect(briefing.headline).toBe("1 active ticket on track");
  });
});
