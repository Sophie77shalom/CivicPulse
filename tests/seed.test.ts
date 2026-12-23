import { describe, expect, it } from "vitest";
import { toReportView } from "@/lib/domain/types";
import { buildSeedReports } from "@/lib/reports/seed";
import { theme } from "@/lib/theme";
import { makeReport } from "./helpers";

const now = new Date("2026-11-20T12:00:00.000Z");

describe("buildSeedReports", () => {
  const reports = buildSeedReports(theme, now);

  it("builds one ticket per theme seed", () => {
    expect(reports).toHaveLength(theme.seed.length);
    expect(new Set(reports.map((report) => report.id)).size).toBe(reports.length);
    expect(new Set(reports.map((report) => report.ref)).size).toBe(reports.length);
  });

  it("orders timestamps before now and keeps timelines sorted", () => {
    for (const report of reports) {
      expect(new Date(report.createdAt).getTime()).toBeLessThan(now.getTime());
      const times = report.timeline.map((event) => new Date(event.at).getTime());
      expect(times).toEqual([...times].sort((a, b) => a - b));
    }
  });

  it("gives resolved seeds a first response, resolution time and note", () => {
    const resolved = reports.filter((report) => report.status === "resolved");
    expect(resolved.length).toBeGreaterThan(0);
    for (const report of resolved) {
      expect(report.resolvedAt).toBeTruthy();
      expect(report.firstResponseAt).toBeTruthy();
      expect(report.resolutionNote).toBeTruthy();
      expect(new Date(report.resolvedAt as string).getTime()).toBeLessThan(now.getTime());
    }
  });

  it("gives in-progress seeds an assignee", () => {
    const inProgress = reports.filter((report) => report.status === "in_progress");
    expect(inProgress.length).toBeGreaterThan(0);
    for (const report of inProgress) {
      expect(report.assignee).toBeTruthy();
      expect(report.firstResponseAt).toBeTruthy();
    }
  });

  it("records duplicate counts in the timeline", () => {
    for (const report of reports.filter((item) => item.reportCount > 1)) {
      expect(report.timeline.some((event) => event.type === "duplicate_reported")).toBe(true);
    }
  });

  it("keeps the channel from the seed config", () => {
    expect(reports.some((report) => report.channel === "sms")).toBe(true);
    expect(reports.some((report) => report.channel === "whatsapp")).toBe(true);
    for (const report of reports) {
      expect(["web", "sms", "whatsapp"]).toContain(report.channel);
    }
  });

  it("schedules follow-ups on active seeds only", () => {
    const withFollowUp = reports.filter((report) => report.followUpOn);
    expect(withFollowUp.length).toBeGreaterThan(0);
    expect(withFollowUp.some((report) => report.followUpOn! < "2026-11-20")).toBe(true);
    for (const report of withFollowUp) {
      expect(report.status).not.toBe("resolved");
      expect(report.timeline.some((event) => event.type === "follow_up_set")).toBe(true);
    }
    for (const report of reports.filter((item) => item.status === "resolved")) {
      expect(report.followUpOn).toBeNull();
      expect(report.timeline.some((event) => event.type === "follow_up_set")).toBe(false);
    }
  });

  it("records community confirmations and the original language", () => {
    const fixed = reports.find((report) => report.communityVerifiedAt);
    expect(fixed?.verifications.filter((item) => item.verdict === "fixed").length).toBeGreaterThanOrEqual(3);
    const swahili = reports.find((report) => report.language === "sw");
    expect(swahili).toBeDefined();
    expect(swahili?.timeline.some((event) => event.type === "submitted")).toBe(true);
    for (const report of reports.filter((item) => item.status !== "merged")) {
      expect(report.verifications.length).toBe(
        report.verifications.filter((item) => item.verdict === "still").length +
          report.verifications.filter((item) => item.verdict === "fixed").length,
      );
    }
  });
});

describe("toReportView", () => {
  it("strips photo bytes but flags their presence", () => {
    const withPhoto = makeReport({
      photoDataUrl: "data:image/webp;base64,AAAA",
      afterPhotoDataUrl: "data:image/webp;base64,BBBB",
    });
    const view = toReportView(withPhoto);
    expect(view.hasPhoto).toBe(true);
    expect(view.hasAfterPhoto).toBe(true);
    expect("photoDataUrl" in view).toBe(false);
    expect("afterPhotoDataUrl" in view).toBe(false);
    expect(toReportView(makeReport())).toMatchObject({
      hasPhoto: false,
      hasAfterPhoto: false,
    });
  });

  it("exposes community counts without leaking verifier tokens", () => {
    const view = toReportView(
      makeReport({
        verifications: [
          { token: "neighbor-secret-1", verdict: "fixed", at: "2026-11-20T09:00:00.000Z" },
          { token: "neighbor-secret-2", verdict: "fixed", at: "2026-11-20T09:05:00.000Z" },
          { token: "neighbor-secret-3", verdict: "still", at: "2026-11-20T09:10:00.000Z" },
        ],
      }),
    );
    expect(view).toMatchObject({ fixedCount: 2, stillCount: 1 });
    expect("verifications" in view).toBe(false);
    expect(JSON.stringify(view)).not.toContain("neighbor-secret");
  });
});
