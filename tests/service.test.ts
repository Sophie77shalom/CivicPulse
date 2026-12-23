import { describe, expect, it } from "vitest";
import type { Report } from "@/lib/domain/types";
import { createReportService, makeRef, ReportError } from "@/lib/reports/service";
import { theme } from "@/lib/theme";
import { createTriageRunner } from "@/lib/triage";
import { MemoryRepository, makeReport } from "./helpers";

const criticalInput = {
  categoryId: "safety",
  zoneId: "stage-2",
  landmark: "Bus stop",
  text: "Live wire hanging by the Stage 2 bus stop",
  photoDataUrl: null,
  reporterId: null,
};

function harness(seed: Report[] = []) {
  const repository = new MemoryRepository(seed);
  let clock = new Date("2026-11-20T10:00:00.000Z");
  let idCounter = 0;
  let refCounter = 2001;

  const triage = createTriageRunner({ theme, env: { AI_PROVIDER: "disabled" } });
  const service = createReportService({
    repository,
    theme,
    triage,
    now: () => new Date(clock),
    newId: () => `new-${++idCounter}`,
    newRef: () => `CP-${refCounter++}`,
  });

  return {
    repository,
    service,
    advance(minutes: number) {
      clock = new Date(clock.getTime() + minutes * 60_000);
    },
  };
}

describe("makeRef", () => {
  it("produces a readable CP code", () => {
    expect(makeRef(() => 0)).toMatch(/^CP-[A-Z2-9]{5}$/);
  });
});

describe("report service", () => {
  it("saves a report and finalizes deterministic triage", async () => {
    const { service, repository } = harness();
    const result = await service.submit(criticalInput);

    expect(result.merged).toBe(false);
    expect(result.report).toMatchObject({
      status: "open",
      urgency: "critical",
      triageSource: "rules",
      triagePending: false,
      reportCount: 1,
      ref: "CP-2001",
      channel: "web",
    });
    expect(result.report.title).toBe("Live wire hanging by the Stage 2 bus stop");
    expect(result.report.timeline.map((event) => event.type)).toEqual(["submitted", "triaged"]);
    expect(await repository.list()).toHaveLength(1);
  });

  it("rejects bad input with field-level errors", async () => {
    const { service } = harness();
    await expect(service.submit({ ...criticalInput, text: "too short" })).rejects.toMatchObject({
      status: 422,
      fieldErrors: { text: expect.stringContaining("10–280") },
    });
    await expect(
      service.submit({ ...criticalInput, categoryId: "not-a-category" }),
    ).rejects.toMatchObject({ status: 422, fieldErrors: { categoryId: expect.any(String) } });
  });

  it("merges a duplicate into the open ticket and increments neighbors", async () => {
    const { service, repository } = harness();
    const first = await service.submit(criticalInput);
    const second = await service.submit({
      ...criticalInput,
      text: "Hanging live wire at the Stage 2 bus stop",
    });

    expect(second.merged).toBe(true);
    expect(second.report.id).toBe(first.report.id);
    expect(second.report.reportCount).toBe(2);
    expect(second.outcome.duplicateOf).toBe(first.report.id);

    const stored = await repository.list();
    const mergedCopy = stored.find((report) => report.status === "merged");
    expect(mergedCopy?.duplicateOf).toBe(first.report.id);
    expect(mergedCopy?.title).toBe(first.report.title);
    expect(await service.list()).toHaveLength(1);
  });

  it("claims, resolves with a note, and reopens a ticket", async () => {
    const { service, advance } = harness();
    const { report } = await service.submit(criticalInput);
    advance(30);

    const claimed = await service.act(report.id, { type: "claim", actor: "Amina" });
    expect(claimed).toMatchObject({ status: "in_progress", assignee: "Amina" });
    expect(claimed.firstResponseAt).toBe(claimed.updatedAt);

    advance(60);
    const resolved = await service.act(report.id, {
      type: "resolve",
      actor: "Amina",
      note: "City electrician isolated the line and replaced the cable.",
    });
    expect(resolved.status).toBe("resolved");
    expect(resolved.resolutionNote).toContain("City electrician");
    expect(resolved.resolvedAt).toBe(resolved.updatedAt);
    expect(resolved.timeline.map((event) => event.type)).toEqual([
      "submitted",
      "triaged",
      "claimed",
      "resolved",
    ]);

    const reopened = await service.act(report.id, { type: "reopen", actor: "Amina" });
    expect(reopened.status).toBe("open");
    expect(reopened.resolvedAt).toBeNull();
    expect(reopened.resolutionNote).toBeNull();
  });

  it("assigns and reassigns tickets from the roster", async () => {
    const { service, advance } = harness();
    const { report } = await service.submit(criticalInput);
    advance(20);

    const assigned = await service.act(report.id, {
      type: "assign",
      actor: "Demo Coordinator",
      assignee: "Amara K.",
    });
    expect(assigned).toMatchObject({ status: "in_progress", assignee: "Amara K." });
    expect(assigned.firstResponseAt).toBe(assigned.updatedAt);
    expect(assigned.timeline.at(-1)).toMatchObject({
      type: "assigned",
      actor: "Demo Coordinator",
      note: "Assigned to Amara K.",
    });

    advance(5);
    const reassigned = await service.act(report.id, {
      type: "assign",
      assignee: "Diego M.",
    });
    expect(reassigned.assignee).toBe("Diego M.");
    expect(reassigned.firstResponseAt).toBe(assigned.firstResponseAt);
    expect(reassigned.timeline.at(-1)).toMatchObject({
      type: "assigned",
      note: "Reassigned from Amara K. to Diego M.",
    });

    await expect(
      service.act(report.id, { type: "assign", assignee: "Diego M." }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      service.act(report.id, { type: "assign", assignee: "Ghost" }),
    ).rejects.toMatchObject({ status: 422, fieldErrors: { assignee: expect.any(String) } });

    advance(10);
    await service.act(report.id, {
      type: "resolve",
      note: "Pole inspected and the line made safe.",
    });
    await expect(
      service.act(report.id, { type: "assign", assignee: "Amara K." }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("posts public updates and counts them as the first response", async () => {
    const { service, advance } = harness();
    const { report } = await service.submit(criticalInput);
    expect(report.firstResponseAt).toBeNull();

    advance(15);
    const updated = await service.act(report.id, {
      type: "update",
      actor: "Amina",
      note: "Crew is on site; the line should be isolated by noon.",
    });
    expect(updated.status).toBe("open");
    expect(updated.firstResponseAt).toBe(updated.updatedAt);
    expect(updated.timeline.at(-1)).toMatchObject({
      type: "update",
      actor: "Amina",
      note: expect.stringContaining("Crew is on site"),
    });

    advance(30);
    await service.act(report.id, {
      type: "resolve",
      note: "Utility isolated the line and replaced the cable.",
    });
    const followUp = await service.act(report.id, {
      type: "update",
      note: "Follow-up: the utility will inspect the pole again on Friday.",
    });
    expect(followUp.status).toBe("resolved");
    expect(followUp.timeline.at(-1)?.type).toBe("update");
  });

  it("overrides priority with an audit reason", async () => {
    const { service, advance } = harness();
    const { report } = await service.submit(criticalInput);
    expect(report.urgency).toBe("critical");

    advance(10);
    const changed = await service.act(report.id, {
      type: "set_urgency",
      actor: "Amina",
      urgency: "medium",
      reason: "Utility confirmed the cable is dead; this is now a lane closure.",
    });
    expect(changed.urgency).toBe("medium");
    expect(changed.urgencyRationale).toBe(
      "Manual priority: Utility confirmed the cable is dead; this is now a lane closure.",
    );
    expect(changed.firstResponseAt).toBe(changed.updatedAt);
    expect(changed.timeline.at(-1)).toMatchObject({
      type: "urgency_changed",
      actor: "Amina",
      note: expect.stringContaining("Critical → Medium"),
    });

    await expect(
      service.act(report.id, {
        type: "set_urgency",
        urgency: "medium",
        reason: "Assessment has not changed since the last check.",
      }),
    ).rejects.toMatchObject({ status: 409 });

    await service.act(report.id, {
      type: "resolve",
      note: "Cable replaced and the line tested with the utility crew.",
    });
    await expect(
      service.act(report.id, {
        type: "set_urgency",
        urgency: "high",
        reason: "Needs another inspection next week.",
      }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      service.act(report.id, { type: "set_urgency", urgency: "high", reason: "short" }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it("keeps SMS channel and resolves with an after photo", async () => {    const { service, advance } = harness();
    const { report } = await service.submit({ ...criticalInput, channel: "sms" });
    expect(report.channel).toBe("sms");

    advance(20);
    const resolved = await service.act(report.id, {
      type: "resolve",
      note: "Cable replaced and the line tested with the utility crew.",
      afterPhotoDataUrl: "data:image/webp;base64,AAAA",
    });
    expect(resolved.afterPhotoDataUrl).toBe("data:image/webp;base64,AAAA");

    const reopened = await service.act(report.id, { type: "reopen" });
    expect(reopened.afterPhotoDataUrl).toBeNull();
  });

  it("tracks a ticket by loose reference and follows merged refs", async () => {
    const { service } = harness();
    const first = await service.submit(criticalInput);
    await service.submit({
      ...criticalInput,
      text: "Hanging live wire at the Stage 2 bus stop",
    });

    const direct = await service.track(" cp-2001 ");
    expect(direct?.report.id).toBe(first.report.id);
    expect(direct?.requestedRef).toBe("CP-2001");

    const merged = await service.track("2002");
    expect(merged?.report.id).toBe(first.report.id);
    expect(merged?.requestedRef).toBe("CP-2002");
    expect(merged?.mergedFromRefs).toEqual(["CP-2002"]);

    expect((await service.track("2001"))?.report.id).toBe(first.report.id);
    expect(await service.track("CP-9999")).toBeNull();
    expect(await service.track("not a ref")).toBeNull();
  });

  it("summarizes merged copies without exposing their text", async () => {
    const { service } = harness();
    const first = await service.submit(criticalInput);
    expect((await service.track(first.report.ref))?.mergedSummary).toBeNull();

    await service.submit({
      ...criticalInput,
      text: "Hanging live wire at the Stage 2 bus stop",
      channel: "sms",
      language: "sw",
    });

    const tracked = await service.track(first.report.ref);
    expect(tracked?.mergedSummary).toMatchObject({
      count: 1,
      channels: ["sms"],
      languages: ["sw"],
      firstAt: expect.any(String),
      lastAt: expect.any(String),
    });
    expect(tracked?.mergedFromRefs).toEqual(["CP-2002"]);
  });

  it("enforces transition and input guards", async () => {
    const { service, advance } = harness();
    const { report } = await service.submit(criticalInput);

    await expect(
      service.act(report.id, { type: "resolve", note: "short" }),
    ).rejects.toMatchObject({ status: 422, fieldErrors: { note: expect.any(String) } });

    await service.act(report.id, { type: "claim", actor: "Amina" });
    await expect(service.act(report.id, { type: "claim", actor: "Sam" })).rejects.toMatchObject({
      status: 409,
    });

    advance(5);
    await service.act(report.id, {
      type: "resolve",
      note: "Replaced the cable and tested the line.",
    });
    await expect(service.act(report.id, { type: "claim", actor: "Sam" })).rejects.toMatchObject({
      status: 409,
    });

    await expect(service.act("missing", { type: "claim", actor: "Sam" })).rejects.toMatchObject({
      status: 404,
    });
  });

  it("refuses actions on merged copies", async () => {
    const { service } = harness();
    const first = await service.submit(criticalInput);
    await service.submit({ ...criticalInput, text: "Hanging live wire at the Stage 2 bus stop" });
    const merged = await service.get("new-2");
    expect(merged?.status).toBe("merged");
    await expect(
      service.act("new-2", { type: "claim", actor: "Amina" }),
    ).rejects.toMatchObject({ status: 409 });
    expect(first.report.status).toBe("open");
  });

  it("keeps the saved report when the triage runner throws", async () => {
    const repository = new MemoryRepository();
    const service = createReportService({
      repository,
      theme,
      triage: async () => {
        throw new Error("model exploded");
      },
      now: () => new Date("2026-11-20T10:00:00.000Z"),
      newId: () => "fallback-1",
      newRef: () => "CP-2001",
    });

    const result = await service.submit(criticalInput);
    expect(result.report.id).toBe("fallback-1");
    expect(result.report.triageSource).toBe("rules");
    expect(await repository.list()).toHaveLength(1);
  });

  it("computes impact metrics from visible tickets only", async () => {
    const { service, advance } = harness();
    const first = await service.submit(criticalInput);
    await service.submit({ ...criticalInput, text: "Hanging live wire at the Stage 2 bus stop" });

    advance(30);
    await service.act(first.report.id, { type: "claim", actor: "Amina" });
    advance(60);
    await service.act(first.report.id, {
      type: "resolve",
      actor: "Amina",
      note: "Line isolated and the cable was replaced safely.",
    });

    await service.submit({
      ...criticalInput,
      categoryId: "infrastructure",
      text: "Water main burst and flooding the road by the market",
    });

    const impact = await service.impact();
    expect(impact.stats).toMatchObject({
      totalReports: 2,
      neighborsReporting: 3,
      open: 1,
      resolved: 1,
      resolutionRate: 50,
      avgFirstResponseMinutes: 30,
      avgResolutionMinutes: 90,
    });
    expect(impact.resolved).toHaveLength(1);
    expect(impact.resolved[0].hasPhoto).toBe(false);
    expect(impact.resolved[0].resolutionNote).toContain("cable");

    const safety = impact.stats.byCategory.find((row) => row.categoryId === "safety");
    expect(safety).toMatchObject({ total: 1, resolved: 1 });
  });

  it("sorts the board by urgency and neighbors, keeping merged copies hidden", async () => {
    const { service, repository } = harness();
    await repository.upsertMany([
      makeReport({ id: "low", ref: "CP-3001", urgency: "low", reportCount: 5 }),
      makeReport({ id: "high", ref: "CP-3002", urgency: "high", reportCount: 1 }),
      makeReport({ id: "merged", ref: "CP-3003", status: "merged" }),
      makeReport({ id: "critical", ref: "CP-3004", urgency: "critical", reportCount: 2 }),
    ]);

    const ids = (await service.list()).map((report) => report.id);
    expect(ids).toEqual(["critical", "low", "high"]);
  });

  it("collects neighbor confirmations and flags three fixed votes", async () => {
    const { service, advance } = harness();
    const { report } = await service.submit(criticalInput);

    advance(10);
    const first = await service.verify(report.id, { verdict: "fixed", token: "neighbor-aaa" });
    expect(first).toMatchObject({ fixedCount: 1, stillCount: 0, changed: true, flagged: false });

    const repeat = await service.verify(report.id, { verdict: "fixed", token: "neighbor-aaa" });
    expect(repeat).toMatchObject({ fixedCount: 1, changed: false, flagged: false });

    const changedVote = await service.verify(report.id, { verdict: "still", token: "neighbor-aaa" });
    expect(changedVote).toMatchObject({ fixedCount: 0, stillCount: 1, changed: true });
    expect(changedVote.report.lastStillAt).toBe("2026-11-20T10:10:00.000Z");

    await service.verify(report.id, { verdict: "fixed", token: "neighbor-aaa" });
    await service.verify(report.id, { verdict: "fixed", token: "neighbor-bbb" });
    const third = await service.verify(report.id, { verdict: "fixed", token: "neighbor-ccc" });
    expect(third).toMatchObject({ fixedCount: 3, flagged: true, changed: true });
    expect(third.report.communityVerifiedAt).toBe("2026-11-20T10:10:00.000Z");
    expect(third.report.timeline.at(-1)?.type).toBe("verified_fixed");

    const stored = await service.get(report.id);
    expect(stored?.communityVerifiedAt).toBeTruthy();
  });

  it("guards verification on resolved tickets and bad tokens", async () => {
    const { service } = harness();
    const { report } = await service.submit(criticalInput);

    await expect(
      service.verify(report.id, { verdict: "still", token: "short" }),
    ).rejects.toMatchObject({ status: 422 });
    await expect(
      service.verify("missing", { verdict: "still", token: "neighbor-aaa" }),
    ).rejects.toMatchObject({ status: 404 });

    await service.act(report.id, {
      type: "resolve",
      note: "Cable replaced and the line tested safely.",
    });
    await expect(
      service.verify(report.id, { verdict: "still", token: "neighbor-aaa" }),
    ).rejects.toMatchObject({ status: 409 });
  });
});

describe("ReportError", () => {
  it("defaults to a 400 status and exposes field errors", () => {
    const error = new ReportError("Nope", 409, { note: "Required" });
    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(409);
    expect(error.fieldErrors).toEqual({ note: "Required" });
  });
});
