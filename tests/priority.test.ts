import { describe, expect, it } from "vitest";
import { priorityScore, sortForBoard } from "@/lib/domain/priority";
import { makeReport } from "./helpers";

describe("priorityScore", () => {
  it("multiplies urgency weight by one plus neighbor count", () => {
    expect(priorityScore({ urgency: "critical", reportCount: 3 })).toBe(16);
    expect(priorityScore({ urgency: "low", reportCount: 2 })).toBe(3);
  });

  it("caps runaway clusters at 20 neighbors and floors at 1", () => {
    expect(priorityScore({ urgency: "high", reportCount: 500 })).toBe(3 * 21);
    expect(priorityScore({ urgency: "high", reportCount: 0 })).toBe(6);
  });
});

describe("sortForBoard", () => {
  it("ranks open before in progress before resolved", () => {
    const sorted = sortForBoard([
      makeReport({ id: "resolved", status: "resolved", urgency: "critical" }),
      makeReport({ id: "progress", status: "in_progress", urgency: "low" }),
      makeReport({ id: "open", status: "open", urgency: "low" }),
    ]);
    expect(sorted.map((report) => report.id)).toEqual(["open", "progress", "resolved"]);
  });

  it("breaks status ties by score and then oldest first", () => {
    const sorted = sortForBoard([
      makeReport({ id: "new-critical", createdAt: "2026-11-20T09:00:00.000Z" }),
      makeReport({ id: "old-critical", createdAt: "2026-11-20T07:00:00.000Z" }),
      makeReport({
        id: "cluster",
        urgency: "medium",
        reportCount: 8,
        createdAt: "2026-11-20T06:00:00.000Z",
      }),
    ]);
    expect(sorted.map((report) => report.id)).toEqual(["cluster", "old-critical", "new-critical"]);
  });

  it("drops merged copies and does not mutate the input", () => {
    const input = [
      makeReport({ id: "a", status: "merged" }),
      makeReport({ id: "b" }),
    ];
    const sorted = sortForBoard(input);
    expect(sorted.map((report) => report.id)).toEqual(["b"]);
    expect(input.map((report) => report.id)).toEqual(["a", "b"]);
  });

  it("works on view objects without photo bytes", () => {
    const views = [
      { urgency: "low" as const, reportCount: 1, status: "open" as const, createdAt: "2026-11-20T08:00:00.000Z", id: "view-1" },
      { urgency: "critical" as const, reportCount: 1, status: "open" as const, createdAt: "2026-11-20T08:01:00.000Z", id: "view-2" },
    ];
    expect(sortForBoard(views).map((view) => view.id)).toEqual(["view-2", "view-1"]);
  });
});
