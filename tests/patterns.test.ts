import { describe, expect, it } from "vitest";
import { findPatterns } from "@/lib/insights/patterns";
import { theme } from "@/lib/theme";
import { makeReport } from "./helpers";

const now = new Date("2026-11-20T10:00:00.000Z");

describe("findPatterns", () => {
  it("flags two active tickets sharing a zone and category", () => {
    const alerts = findPatterns(
      [
        makeReport({ id: "a", ref: "CP-1002" }),
        makeReport({ id: "b", ref: "CP-1001" }),
      ],
      theme,
      now,
    );

    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      zoneId: "stage-2",
      categoryId: "safety",
      count: 2,
      refs: ["CP-1001", "CP-1002"],
      urgency: "critical",
    });
    expect(alerts[0].headline).toContain("Stage 2");
    expect(alerts[0].recommendation).toMatch(/utility|fire service|inspect/i);
  });

  it("ignores resolved tickets, old tickets, and single reports", () => {
    const alerts = findPatterns(
      [
        makeReport({ id: "open", ref: "CP-1001" }),
        makeReport({ id: "resolved", ref: "CP-1002", status: "resolved" }),
        makeReport({ id: "old", ref: "CP-1003", createdAt: "2026-11-10T08:00:00.000Z" }),
        makeReport({ id: "lone", ref: "CP-1004", categoryId: "supplies" }),
      ],
      theme,
      now,
    );

    expect(alerts).toHaveLength(0);
  });

  it("honors a shorter window and sorts the biggest cluster first", () => {
    const reports = [
      makeReport({ id: "s1", ref: "CP-1001", createdAt: "2026-11-20T09:30:00.000Z" }),
      makeReport({ id: "s2", ref: "CP-1002", createdAt: "2026-11-20T09:30:00.000Z" }),
      makeReport({ id: "s3", ref: "CP-1003", urgency: "high", createdAt: "2026-11-20T06:00:00.000Z" }),
      makeReport({
        id: "i1",
        ref: "CP-1004",
        categoryId: "infrastructure",
        urgency: "low",
        createdAt: "2026-11-20T09:30:00.000Z",
      }),
      makeReport({
        id: "i2",
        ref: "CP-1005",
        categoryId: "infrastructure",
        urgency: "low",
        createdAt: "2026-11-20T09:30:00.000Z",
      }),
    ];

    const alerts = findPatterns(reports, theme, now);
    expect(alerts.map((alert) => alert.count)).toEqual([3, 2]);
    expect(alerts[0].urgency).toBe("critical");

    const recent = findPatterns(reports, theme, now, 1);
    expect(recent.map((alert) => alert.count)).toEqual([2, 2]);
    expect(recent.some((alert) => alert.refs.includes("CP-1003"))).toBe(false);
  });
});
