import { describe, expect, it } from "vitest";
import { findRecurrences } from "@/lib/insights/recurrence";
import { makeReport } from "./helpers";

const fixed = (
  id: string,
  ref: string,
  resolvedAt: string,
  overrides: Parameters<typeof makeReport>[0] = {},
) =>
  makeReport({
    id,
    ref,
    status: "resolved",
    resolvedAt,
    resolutionNote: `${ref} was repaired.`,
    ...overrides,
  });

describe("findRecurrences", () => {
  it("flags an active ticket whose zone and category was fixed before", () => {
    const map = findRecurrences([
      fixed("old", "CP-9001", "2026-11-03T12:00:00.000Z"),
      makeReport({
        id: "new",
        ref: "CP-9100",
        createdAt: "2026-11-10T12:00:00.000Z",
        status: "open",
      }),
    ]);

    expect(map.size).toBe(1);
    expect(map.get("new")).toMatchObject({
      count: 1,
      lastFixedAt: "2026-11-03T12:00:00.000Z",
      daysSinceLastFix: 7,
      spanDays: 0,
    });
    expect(map.get("new")?.priorFixes[0]).toMatchObject({
      ref: "CP-9001",
      resolutionNote: "CP-9001 was repaired.",
    });
  });

  it("orders multiple earlier fixes newest first and measures the span", () => {
    const map = findRecurrences([
      fixed("first", "CP-9001", "2026-10-20T08:00:00.000Z"),
      fixed("second", "CP-9002", "2026-11-02T08:00:00.000Z"),
      fixed("third", "CP-9003", "2026-11-06T08:00:00.000Z"),
      makeReport({
        id: "new",
        ref: "CP-9100",
        createdAt: "2026-11-10T08:00:00.000Z",
        status: "in_progress",
      }),
    ]);

    const info = map.get("new");
    expect(info?.count).toBe(3);
    expect(info?.priorFixes.map((fix) => fix.ref)).toEqual(["CP-9003", "CP-9002", "CP-9001"]);
    expect(info?.spanDays).toBe(17);
    expect(info?.daysSinceLastFix).toBe(4);
  });

  it("ignores fixes that happened after the new report arrived", () => {
    const map = findRecurrences([
      fixed("later", "CP-9001", "2026-11-10T13:00:00.000Z"),
      makeReport({ id: "new", createdAt: "2026-11-10T12:00:00.000Z", status: "open" }),
    ]);
    expect(map.size).toBe(0);
  });

  it("ignores other zones, categories, statuses and out-of-window fixes", () => {
    const map = findRecurrences([
      fixed("zone", "CP-9001", "2026-11-05T08:00:00.000Z", { zoneId: "elm" }),
      fixed("category", "CP-9002", "2026-11-05T08:00:00.000Z", { categoryId: "environment" }),
      fixed("merged", "CP-9003", "2026-11-05T08:00:00.000Z", { status: "merged" }),
      fixed("stale", "CP-9004", "2026-08-01T08:00:00.000Z"),
      makeReport({
        id: "new",
        createdAt: "2026-11-10T08:00:00.000Z",
        status: "resolved",
        resolvedAt: "2026-11-11T08:00:00.000Z",
      }),
    ]);
    expect(map.size).toBe(0);
  });

  it("honours a custom window", () => {
    const reports = [
      fixed("old", "CP-9001", "2026-10-01T08:00:00.000Z"),
      makeReport({ id: "new", createdAt: "2026-11-10T08:00:00.000Z", status: "open" }),
    ];
    expect(findRecurrences(reports, { windowDays: 60 }).size).toBe(1);
    expect(findRecurrences(reports, { windowDays: 30 }).size).toBe(0);
  });

  it("returns an empty map when there is nothing to compare", () => {
    expect(findRecurrences([]).size).toBe(0);
    expect(findRecurrences([makeReport()]).size).toBe(0);
  });
});
