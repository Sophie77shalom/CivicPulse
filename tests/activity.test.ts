import { describe, expect, it } from "vitest";
import { activityKind, buildActivityFeed, countActivity } from "@/lib/audit/activity";
import { makeReport } from "./helpers";

const flooded = makeReport({
  id: "a",
  ref: "CP-3001",
  title: "Flooded underpass",
  status: "resolved",
  zoneId: "riverside",
  urgency: "high",
  timeline: [
    { at: "2026-11-20T08:00:00.000Z", type: "submitted" },
    { at: "2026-11-20T09:00:00.000Z", type: "claimed", actor: "Amina", note: "On it" },
    { at: "2026-11-20T12:00:00.000Z", type: "resolved", actor: "Amina", note: "Drain cleared" },
  ],
});

const gas = makeReport({
  id: "b",
  ref: "CP-3002",
  title: "Gas smell",
  zoneId: "greenfield",
  urgency: "critical",
  timeline: [
    { at: "2026-11-20T10:00:00.000Z", type: "submitted" },
    {
      at: "2026-11-20T11:00:00.000Z",
      type: "urgency_changed",
      actor: "Amina",
      note: "Priority High → Critical: gas",
    },
  ],
});

const merged = makeReport({
  id: "c",
  ref: "CP-3003",
  status: "merged",
  timeline: [{ at: "2026-11-20T13:00:00.000Z", type: "submitted" }],
});

describe("activity feed", () => {
  it("flattens non-merged timelines newest first", () => {
    const feed = buildActivityFeed([flooded, gas, merged]);
    expect(feed.map((entry) => `${entry.ref}:${entry.type}`)).toEqual([
      "CP-3001:resolved",
      "CP-3002:urgency_changed",
      "CP-3002:submitted",
      "CP-3001:claimed",
      "CP-3001:submitted",
    ]);
    expect(feed[0]).toMatchObject({
      actor: "Amina",
      note: "Drain cleared",
      kind: "resolution",
      title: "Flooded underpass",
    });
    expect(feed[1].kind).toBe("priority");
    expect(feed[2].actor).toBeNull();
  });

  it("limits entries and counts kinds", () => {
    const all = buildActivityFeed([flooded, gas]);
    expect(buildActivityFeed([flooded, gas], { limit: 2 })).toHaveLength(2);
    expect(countActivity(all)).toEqual({
      intake: 2,
      response: 1,
      resolution: 1,
      priority: 1,
      community: 0,
    });
  });

  it("maps every timeline type to a filter kind", () => {
    expect(activityKind("submitted")).toBe("intake");
    expect(activityKind("claimed")).toBe("response");
    expect(activityKind("assigned")).toBe("response");
    expect(activityKind("update")).toBe("response");
    expect(activityKind("follow_up_set")).toBe("response");
    expect(activityKind("follow_up_cleared")).toBe("response");
    expect(activityKind("resolved")).toBe("resolution");
    expect(activityKind("urgency_changed")).toBe("priority");
    expect(activityKind("verified_fixed")).toBe("community");
    expect(activityKind("verified_still")).toBe("community");
  });
});
