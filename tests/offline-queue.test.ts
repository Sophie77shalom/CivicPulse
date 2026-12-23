import { describe, expect, it, vi } from "vitest";
import {
  MAX_QUEUE,
  QUEUE_KEY,
  capQueue,
  enqueueReport,
  flushQueued,
  readQueue,
  removeQueued,
  retriableStatus,
  writeQueue,
  type QueuedPayload,
  type QueuedReport,
} from "@/lib/client/offline-queue";

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

const payload: QueuedPayload = {
  categoryId: "safety",
  zoneId: "stage-2",
  landmark: "Bus stop",
  text: "Live wire hanging by the Stage 2 bus stop",
  photoDataUrl: null,
  reporterId: "reporter-1",
};

function queued(clientId: string, text = payload.text): QueuedReport {
  return {
    clientId,
    queuedAt: "2026-11-20T10:00:00.000Z",
    payload: { ...payload, text },
  };
}

describe("queue persistence", () => {
  it("round-trips through storage", () => {
    const storage = memoryStorage();
    writeQueue(storage, [queued("a")]);
    expect(readQueue(storage)).toEqual([queued("a")]);
  });

  it("ignores corrupt entries and malformed storage", () => {
    expect(readQueue(memoryStorage({ [QUEUE_KEY]: "not json" }))).toEqual([]);
    expect(readQueue(memoryStorage({ [QUEUE_KEY]: JSON.stringify({ nope: true }) }))).toEqual([]);
    expect(
      readQueue(
        memoryStorage({
          [QUEUE_KEY]: JSON.stringify([{ clientId: 1 }, queued("ok")]),
        }),
      ),
    ).toEqual([queued("ok")]);
  });

  it("survives a missing storage implementation", () => {
    expect(readQueue(null)).toEqual([]);
  });
});

describe("queue operations", () => {
  it("enqueues with a provided id and timestamp", () => {
    const items = enqueueReport([], payload, new Date("2026-11-20T10:00:00.000Z"), "client-1");
    expect(items).toEqual([{ clientId: "client-1", queuedAt: "2026-11-20T10:00:00.000Z", payload }]);
  });

  it("caps the queue at the newest entries", () => {
    const items = Array.from({ length: MAX_QUEUE }, (_, index) => queued(`q${index}`));
    const capped = capQueue([...items, queued("newest")]);
    expect(capped).toHaveLength(MAX_QUEUE);
    expect(capped.at(-1)?.clientId).toBe("newest");
    expect(capped[0].clientId).toBe("q1");
  });

  it("removes only the targeted entry", () => {
    expect(removeQueued([queued("a"), queued("b")], "a").map((item) => item.clientId)).toEqual([
      "b",
    ]);
  });
});

describe("flushQueued", () => {
  it("syncs everything in order", async () => {
    const send = vi.fn(async (_entry: QueuedPayload) => ({ ok: true, retriable: false }));
    const result = await flushQueued([queued("a"), queued("b")], send);

    expect(result).toEqual({ synced: 2, rejected: 0, remaining: [], error: null });
    expect(send.mock.calls.map(([entry]) => entry.text)).toEqual([payload.text, payload.text]);
  });

  it("stops at the first retriable failure and keeps the rest", async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, retriable: false })
      .mockResolvedValueOnce({ ok: false, retriable: true });
    const result = await flushQueued([queued("a"), queued("b"), queued("c")], send);

    expect(result.synced).toBe(1);
    expect(result.remaining.map((item) => item.clientId)).toEqual(["b", "c"]);
    expect(result.error).toMatch(/retry automatically/);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("treats thrown send errors as retriable", async () => {
    const result = await flushQueued([queued("a")], async () => {
      throw new Error("offline");
    });
    expect(result.synced).toBe(0);
    expect(result.remaining.map((item) => item.clientId)).toEqual(["a"]);
  });

  it("drops rejected payloads and continues", async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, retriable: false })
      .mockResolvedValueOnce({ ok: true, retriable: false });
    const result = await flushQueued([queued("bad"), queued("good")], send);

    expect(result).toMatchObject({ synced: 1, rejected: 1, remaining: [], error: null });
  });
});

describe("retriableStatus", () => {
  it("keeps throttled and server failures queued", () => {
    expect(retriableStatus(429)).toBe(true);
    expect(retriableStatus(500)).toBe(true);
    expect(retriableStatus(503)).toBe(true);
  });

  it("treats client validation and conflict responses as final", () => {
    expect(retriableStatus(401)).toBe(false);
    expect(retriableStatus(409)).toBe(false);
    expect(retriableStatus(422)).toBe(false);
  });
});
