import { describe, expect, it } from "vitest";
import { buildFollowUps } from "@/lib/insights/follow-ups";
import { makeReport } from "./helpers";

const now = new Date("2026-11-20T10:00:00.000Z");

describe("buildFollowUps", () => {
  it("sorts promised follow-ups by date and counts their state", () => {
    const summary = buildFollowUps(
      [
        makeReport({ id: "late", ref: "CP-1", followUpOn: "2026-11-18", status: "in_progress" }),
        makeReport({ id: "today", ref: "CP-2", followUpOn: "2026-11-20", urgency: "critical" }),
        makeReport({ id: "soon", ref: "CP-3", followUpOn: "2026-11-24" }),
        makeReport({ id: "later", ref: "CP-4", followUpOn: "2026-12-02" }),
      ],
      now,
    );

    expect(summary.rows.map((row) => row.ref)).toEqual(["CP-1", "CP-2", "CP-3", "CP-4"]);
    expect(summary.rows.map((row) => row.state)).toEqual([
      "overdue",
      "today",
      "upcoming",
      "upcoming",
    ]);
    expect(summary).toMatchObject({ overdue: 1, today: 1, upcoming: 2 });
    expect(summary.next).toMatchObject({ ref: "CP-1", daysUntil: -2 });
  });

  it("ignores merged, resolved and undated tickets", () => {
    const summary = buildFollowUps(
      [
        makeReport({ id: "merged", status: "merged", followUpOn: "2026-11-21" }),
        makeReport({ id: "resolved", status: "resolved", followUpOn: "2026-11-21" }),
        makeReport({ id: "none", followUpOn: null }),
        makeReport({ id: "live", ref: "CP-9", followUpOn: "2026-11-21" }),
      ],
      now,
    );

    expect(summary.rows).toHaveLength(1);
    expect(summary.rows[0]).toMatchObject({
      ref: "CP-9",
      assignee: null,
      urgency: "critical",
      zoneId: "stage-2",
    });
  });

  it("returns an empty summary when nothing is promised", () => {
    const summary = buildFollowUps([makeReport()], now);
    expect(summary).toMatchObject({ rows: [], overdue: 0, today: 0, upcoming: 0, next: null });
  });
});
