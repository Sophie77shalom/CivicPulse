import { describe, expect, it } from "vitest";
import { buildWeeklyDigest } from "@/lib/insights/digest";
import { theme } from "@/lib/theme";
import { makeReport } from "./helpers";

const now = new Date("2026-11-20T12:00:00.000Z");

describe("buildWeeklyDigest", () => {
  const reports = [
    makeReport({
      id: "a",
      ref: "CP-3001",
      createdAt: "2026-11-18T09:00:00.000Z",
      urgency: "critical",
      categoryId: "safety",
      zoneId: "stage-2",
      reportCount: 2,
      status: "open",
    }),
    makeReport({
      id: "b",
      ref: "CP-3002",
      createdAt: "2026-11-19T06:00:00.000Z",
      categoryId: "infrastructure",
      zoneId: "riverside",
      reportCount: 3,
      status: "resolved",
      firstResponseAt: "2026-11-19T09:00:00.000Z",
      resolvedAt: "2026-11-19T10:00:00.000Z",
      resolutionNote: "Cleared the culvert and reopened the path.",
    }),
    makeReport({
      id: "c",
      ref: "CP-3003",
      createdAt: "2026-11-19T08:00:00.000Z",
      categoryId: "infrastructure",
      zoneId: "riverside",
      reportCount: 1,
      urgency: "low",
      status: "open",
    }),
    makeReport({
      id: "d",
      ref: "CP-3004",
      createdAt: "2026-11-10T09:00:00.000Z",
      urgency: "low",
      reportCount: 1,
      status: "open",
    }),
    makeReport({
      id: "e",
      ref: "CP-3005",
      createdAt: "2026-11-01T00:00:00.000Z",
      urgency: "high",
      reportCount: 4,
      status: "resolved",
      firstResponseAt: "2026-11-01T02:00:00.000Z",
      resolvedAt: "2026-11-20T00:00:00.000Z",
      resolutionNote: "Rebuilt the handrail with the volunteer crew.",
    }),
    makeReport({
      id: "f",
      ref: "CP-3006",
      status: "merged",
      createdAt: "2026-11-18T10:00:00.000Z",
      duplicateOf: "a",
    }),
  ];

  const digest = buildWeeklyDigest(reports, theme, now);

  it("counts only non-merged tickets inside the window", () => {
    expect(digest.submitted).toBe(3);
    expect(digest.previousSubmitted).toBe(1);
    expect(digest.neighbors).toBe(6);
    expect(digest.changePercent).toBe(200);
  });

  it("counts resolutions by their resolved timestamp", () => {
    expect(digest.resolved).toBe(2);
    expect(digest.resolvedTickets.map((report) => report.ref)).toEqual(["CP-3005", "CP-3002"]);
    expect(digest.resolutionRate).toBe(67);
    expect(digest.avgResolutionMinutes).not.toBeNull();
  });

  it("measures response attainment for closures in the window", () => {
    expect(digest.responseSla).toEqual({ total: 2, met: 1, missed: 1, rate: 50 });
  });

  it("surfaces the busiest category and zone", () => {
    expect(digest.topCategory).toEqual({ label: "Infrastructure", count: 2 });
    expect(digest.topZone).toEqual({ label: "Riverside Park", count: 2 });
    expect(digest.criticalOpen).toBe(1);
  });

  it("lists the oldest open tickets for attention", () => {
    expect(digest.attention.map((report) => report.ref)).toEqual([
      "CP-3004",
      "CP-3001",
      "CP-3003",
    ]);
  });

  it("handles a quiet week without dividing by zero", () => {
    const empty = buildWeeklyDigest([], theme, now);
    expect(empty.changePercent).toBeNull();
    expect(empty.resolutionRate).toBe(0);
    expect(empty.avgResolutionMinutes).toBeNull();
    expect(empty.topCategory).toBeNull();
    expect(empty.topZone).toBeNull();
    expect(empty.recurring).toBe(0);
    expect(empty.responseSla).toEqual({ total: 0, met: 0, missed: 0, rate: null });
  });

  it("counts active tickets repeating an earlier fix", () => {
    const repeat = buildWeeklyDigest(
      [
        makeReport({
          id: "hold",
          ref: "CP-4001",
          categoryId: "infrastructure",
          zoneId: "riverside",
          createdAt: "2026-10-20T09:00:00.000Z",
          status: "resolved",
          firstResponseAt: "2026-10-20T10:00:00.000Z",
          resolvedAt: "2026-10-21T09:00:00.000Z",
          resolutionNote: "Cleared the blocked drain.",
        }),
        makeReport({
          id: "back",
          ref: "CP-4002",
          categoryId: "infrastructure",
          zoneId: "riverside",
          createdAt: "2026-11-18T09:00:00.000Z",
          status: "open",
        }),
        makeReport({
          id: "other",
          ref: "CP-4003",
          categoryId: "safety",
          zoneId: "riverside",
          createdAt: "2026-11-18T10:00:00.000Z",
          status: "open",
        }),
      ],
      theme,
      now,
    );
    expect(repeat.recurring).toBe(1);
  });
});
