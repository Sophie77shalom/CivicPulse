import { describe, expect, it } from "vitest";
import { theme } from "@/lib/theme";
import { buildZoneReport, buildZoneReports } from "@/lib/insights/zone-report";
import { makeReport } from "./helpers";

describe("zone report", () => {
  const reports = [
    makeReport({
      id: "open-critical",
      ref: "CP-5001",
      zoneId: "stage-2",
      categoryId: "safety",
      urgency: "critical",
      status: "open",
      reportCount: 3,
      createdAt: "2026-11-20T08:00:00.000Z",
      firstResponseAt: "2026-11-20T08:30:00.000Z",
    }),
    makeReport({
      id: "open-medium",
      ref: "CP-5002",
      zoneId: "stage-2",
      categoryId: "environment",
      urgency: "medium",
      status: "open",
      reportCount: 1,
      createdAt: "2026-11-21T09:00:00.000Z",
    }),
    makeReport({
      id: "progress-high",
      ref: "CP-5003",
      zoneId: "stage-2",
      categoryId: "safety",
      urgency: "high",
      status: "in_progress",
      reportCount: 2,
      createdAt: "2026-11-19T08:00:00.000Z",
      firstResponseAt: "2026-11-19T13:00:00.000Z",
    }),
    makeReport({
      id: "resolved-old",
      ref: "CP-5004",
      zoneId: "stage-2",
      categoryId: "safety",
      status: "resolved",
      urgency: "low",
      reportCount: 1,
      createdAt: "2026-11-18T08:00:00.000Z",
      firstResponseAt: "2026-11-18T08:05:00.000Z",
      resolvedAt: "2026-11-18T09:00:00.000Z",
      resolutionNote: "Replaced the burnt bulb.",
    }),
    makeReport({
      id: "resolved-new",
      ref: "CP-5005",
      zoneId: "stage-2",
      categoryId: "environment",
      status: "resolved",
      urgency: "low",
      reportCount: 1,
      createdAt: "2026-11-20T08:00:00.000Z",
      resolvedAt: "2026-11-20T12:00:00.000Z",
      resolutionNote: "Cleared the drain.",
    }),
    makeReport({
      id: "merged",
      ref: "CP-5006",
      zoneId: "stage-2",
      status: "merged",
      duplicateOf: "open-critical",
      reportCount: 1,
    }),
    makeReport({
      id: "other-zone",
      ref: "CP-5007",
      zoneId: "riverside",
      status: "open",
    }),
  ];

  const zone = buildZoneReport(reports, theme, "stage-2");

  it("returns null for an unknown zone but covers every configured zone", () => {
    expect(buildZoneReport(reports, theme, "nowhere")).toBeNull();
    expect(buildZoneReports(reports, theme).map((item) => item.zoneId)).toEqual(
      theme.zones.map((item) => item.id),
    );
  });

  it("counts visible tickets in the zone and ignores merged and other zones", () => {
    expect(zone).not.toBeNull();
    expect(zone?.total).toBe(5);
    expect(zone?.open).toBe(2);
    expect(zone?.inProgress).toBe(1);
    expect(zone?.resolved).toBe(2);
    expect(zone?.criticalOpen).toBe(1);
    expect(zone?.neighbors).toBe(8);
    expect(zone?.resolutionRate).toBe(40);
  });

  it("measures first-response attainment against each urgency target", () => {
    expect(zone?.responseSla).toEqual({ total: 3, met: 2, missed: 1, rate: 67 });
    expect(zone?.avgFirstResponseMinutes).toBe(112);
  });

  it("averages resolution time and lists the newest fixes first", () => {
    expect(zone?.avgResolutionMinutes).toBe(150);
    expect(zone?.recentFixes.map((report) => report.ref)).toEqual(["CP-5005", "CP-5004"]);
  });

  it("ranks the open queue by priority and exposes only categories present", () => {
    expect(zone?.openTickets.map((report) => report.ref)).toEqual([
      "CP-5001",
      "CP-5002",
      "CP-5003",
    ]);
    expect(zone?.byCategory).toEqual([
      { categoryId: "safety", label: "Safety hazard", total: 3, open: 2, resolved: 1 },
      { categoryId: "environment", label: "Sanitation", total: 2, open: 1, resolved: 1 },
    ]);
  });
});
