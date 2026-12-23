import { describe, expect, it } from "vitest";
import {
  formatDuration,
  formatShortDate,
  minutesBetween,
  relativeTime,
} from "@/lib/domain/time";

const now = new Date("2026-11-20T12:00:00.000Z");

describe("relativeTime", () => {
  it("describes recent and past reports", () => {
    expect(relativeTime("2026-11-20T11:59:30.000Z", now)).toBe("just now");
    expect(relativeTime("2026-11-20T11:40:00.000Z", now)).toBe("20 min ago");
    expect(relativeTime("2026-11-20T09:00:00.000Z", now)).toBe("3 hrs ago");
    expect(relativeTime("2026-11-18T12:00:00.000Z", now)).toBe("2 days ago");
    expect(relativeTime("2026-11-01T12:00:00.000Z", now)).toBe("3 wks ago");
  });

  it("handles invalid dates", () => {
    expect(relativeTime("not-a-date", now)).toBe("");
  });
});

describe("formatDuration", () => {
  it("formats minutes, hours, and days", () => {
    expect(formatDuration(12)).toBe("12 min");
    expect(formatDuration(90)).toBe("1h 30m");
    expect(formatDuration(120)).toBe("2h");
    expect(formatDuration(1500)).toBe("1d 1h");
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(Number.NaN)).toBe("—");
  });
});

describe("minutesBetween", () => {
  it("never returns a negative duration", () => {
    expect(minutesBetween("2026-11-20T10:00:00.000Z", "2026-11-20T11:30:00.000Z")).toBe(90);
    expect(minutesBetween("2026-11-20T11:30:00.000Z", "2026-11-20T10:00:00.000Z")).toBe(0);
  });
});

describe("formatShortDate", () => {
  it("formats with the time zone passed by the environment", () => {
    expect(formatShortDate("2026-11-20T10:00:00.000Z", "en-US")).toMatch(/Nov 20/);
    expect(formatShortDate("invalid")).toBe("");
  });
});
