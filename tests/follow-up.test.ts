import { describe, expect, it } from "vitest";
import {
  addDays,
  dateKey,
  daysUntilDate,
  followUpLabel,
  followUpState,
  parseDateKey,
} from "@/lib/domain/follow-up";
import type { Report } from "@/lib/domain/types";
import { createReportService } from "@/lib/reports/service";
import { theme } from "@/lib/theme";
import { createTriageRunner } from "@/lib/triage";
import { MemoryRepository, makeReport } from "./helpers";

const now = new Date("2026-11-20T10:00:00.000Z");

function harness(seed: Report[] = []) {
  const repository = new MemoryRepository(seed);
  const triage = createTriageRunner({ theme, env: { AI_PROVIDER: "disabled" } });
  const service = createReportService({
    repository,
    theme,
    triage,
    now: () => new Date(now),
    newId: () => "new-1",
    newRef: () => "CP-2001",
  });
  return { repository, service };
}

describe("follow-up dates", () => {
  it("formats UTC day keys and adds days across month boundaries", () => {
    expect(dateKey(now)).toBe("2026-11-20");
    expect(addDays(now, 0)).toBe("2026-11-20");
    expect(addDays(now, 10)).toBe("2026-11-30");
    expect(addDays(now, 11)).toBe("2026-12-01");
    expect(addDays(now, -1)).toBe("2026-11-19");
  });

  it("accepts only real calendar dates", () => {
    expect(parseDateKey("2026-11-22")?.toISOString()).toBe("2026-11-22T00:00:00.000Z");
    expect(parseDateKey("2026-02-30")).toBeNull();
    expect(parseDateKey("2026-13-01")).toBeNull();
    expect(parseDateKey("22-11-2026")).toBeNull();
    expect(parseDateKey("tomorrow")).toBeNull();
  });

  it("counts whole days until the date", () => {
    expect(daysUntilDate("2026-11-20", now)).toBe(0);
    expect(daysUntilDate("2026-11-23", now)).toBe(3);
    expect(daysUntilDate("2026-11-19", now)).toBe(-1);
  });

  it("labels overdue, today and upcoming follow-ups", () => {
    expect(followUpState("2026-11-18", now)).toBe("overdue");
    expect(followUpState("2026-11-20", now)).toBe("today");
    expect(followUpState("2026-11-25", now)).toBe("upcoming");
    expect(followUpLabel("2026-11-19", now)).toBe("Follow-up overdue by 1 day");
    expect(followUpLabel("2026-11-17", now)).toBe("Follow-up overdue by 3 days");
    expect(followUpLabel("2026-11-20", now)).toBe("Follow-up due today");
    expect(followUpLabel("2026-11-21", now)).toBe("Follow-up in 1 day");
    expect(followUpLabel("2026-11-26", now)).toBe("Follow-up in 6 days");
  });
});

describe("follow-up actions", () => {
  it("schedules a follow-up with an audit trail", async () => {
    const { service, repository } = harness([
      makeReport({ id: "a", status: "open" }),
    ]);

    const updated = await service.act("a", {
      type: "set_follow_up",
      actor: "Demo Coordinator",
      followUpOn: "2026-11-22",
    });
    expect(updated.followUpOn).toBe("2026-11-22");
    expect(updated.status).toBe("open");
    expect(updated.timeline.at(-1)).toMatchObject({
      type: "follow_up_set",
      actor: "Demo Coordinator",
      note: "Follow-up scheduled for 2026-11-22",
    });
    expect((await repository.getById("a"))?.followUpOn).toBe("2026-11-22");

    const cleared = await service.act("a", { type: "set_follow_up", followUpOn: null });
    expect(cleared.followUpOn).toBeNull();
    expect(cleared.timeline.at(-1)).toMatchObject({
      type: "follow_up_cleared",
      note: "Follow-up cleared",
    });
  });

  it("accepts an empty string from the date input as a clear", async () => {
    const { service } = harness([
      makeReport({ id: "a", followUpOn: "2026-11-21" }),
    ]);
    const cleared = await service.act("a", { type: "set_follow_up", followUpOn: "" });
    expect(cleared.followUpOn).toBeNull();
  });

  it("rejects past and invalid dates", async () => {
    const { service } = harness([makeReport({ id: "a" })]);
    await expect(
      service.act("a", { type: "set_follow_up", followUpOn: "2026-11-19" }),
    ).rejects.toMatchObject({ status: 422, fieldErrors: { followUpOn: expect.any(String) } });
    await expect(
      service.act("a", { type: "set_follow_up", followUpOn: "2026-02-30" }),
    ).rejects.toMatchObject({ status: 422, fieldErrors: { followUpOn: expect.any(String) } });
  });

  it("refuses no-op changes and clearing an empty promise", async () => {
    const { service } = harness([makeReport({ id: "a" })]);
    await expect(
      service.act("a", { type: "set_follow_up", followUpOn: null }),
    ).rejects.toMatchObject({ status: 409 });

    const set = await service.act("a", { type: "set_follow_up", followUpOn: "2026-11-22" });
    expect(set.followUpOn).toBe("2026-11-22");
    await expect(
      service.act("a", { type: "set_follow_up", followUpOn: "2026-11-22" }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("blocks follow-ups on resolved tickets", async () => {
    const { service } = harness([
      makeReport({ id: "a", status: "resolved", resolvedAt: "2026-11-19T09:00:00.000Z" }),
    ]);
    await expect(
      service.act("a", { type: "set_follow_up", followUpOn: "2026-11-25" }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("clears the follow-up when the ticket is resolved", async () => {
    const { service } = harness([
      makeReport({ id: "a", status: "in_progress", assignee: "Amara K.", followUpOn: "2026-11-25" }),
    ]);
    const resolved = await service.act("a", {
      type: "resolve",
      note: "Repaired and inspected.",
    });
    expect(resolved.status).toBe("resolved");
    expect(resolved.followUpOn).toBeNull();
  });
});
