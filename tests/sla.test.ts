import { describe, expect, it } from "vitest";
import { isOverdue, slaForReport } from "@/lib/domain/sla";

const created = "2026-11-20T10:00:00.000Z";
const minutesAfter = (minutes: number) =>
  new Date(new Date(created).getTime() + minutes * 60_000);

const base = {
  urgency: "high" as const,
  createdAt: created,
  firstResponseAt: null,
};

describe("slaForReport", () => {
  it("reports time remaining for an open ticket inside its target", () => {
    const info = slaForReport({ ...base, status: "open" }, 240, minutesAfter(60));
    expect(info.state).toBe("on_track");
    expect(info.minutesRemaining).toBe(180);
    expect(info.dueAt).toBe(minutesAfter(240).toISOString());
    expect(info.responseMinutes).toBeNull();
  });

  it("flags the last quarter of the window as due soon", () => {
    expect(slaForReport({ ...base, status: "open" }, 240, minutesAfter(190)).state).toBe(
      "due_soon",
    );
    expect(slaForReport({ ...base, status: "open" }, 60, minutesAfter(50)).state).toBe(
      "due_soon",
    );
  });

  it("reports overdue minutes once the target passes", () => {
    const info = slaForReport({ ...base, status: "open" }, 240, minutesAfter(300));
    expect(info.state).toBe("overdue");
    expect(info.overdueMinutes).toBe(60);
    expect(info.minutesRemaining).toBe(-60);
  });

  it("measures the first response for claimed tickets", () => {
    const met = slaForReport(
      { ...base, status: "in_progress", firstResponseAt: minutesAfter(30).toISOString() },
      240,
      minutesAfter(120),
    );
    expect(met.state).toBe("met");
    expect(met.responseMinutes).toBe(30);

    const late = slaForReport(
      { ...base, status: "in_progress", firstResponseAt: minutesAfter(300).toISOString() },
      240,
      minutesAfter(360),
    );
    expect(late.state).toBe("late");
  });

  it("distinguishes met and missed resolutions", () => {
    expect(
      slaForReport(
        { ...base, status: "resolved", firstResponseAt: minutesAfter(30).toISOString() },
        240,
        minutesAfter(600),
      ).state,
    ).toBe("met");
    expect(
      slaForReport(
        { ...base, status: "resolved", firstResponseAt: minutesAfter(300).toISOString() },
        240,
        minutesAfter(600),
      ).state,
    ).toBe("missed");
  });

  it("does not score merged copies", () => {
    expect(
      slaForReport({ ...base, status: "merged" }, 240, minutesAfter(10)).state,
    ).toBe("none");
  });
});

describe("isOverdue", () => {
  it("only counts open tickets that have not been responded to", () => {
    const target = 240;
    expect(isOverdue({ ...base, status: "open" }, target, minutesAfter(100))).toBe(false);
    expect(isOverdue({ ...base, status: "open" }, target, minutesAfter(300))).toBe(true);
    expect(
      isOverdue(
        { ...base, status: "in_progress", firstResponseAt: minutesAfter(20).toISOString() },
        target,
        minutesAfter(300),
      ),
    ).toBe(false);
    expect(
      isOverdue(
        { ...base, status: "resolved", firstResponseAt: minutesAfter(20).toISOString() },
        target,
        minutesAfter(300),
      ),
    ).toBe(false);
  });
});
