import { describe, expect, it, vi } from "vitest";
import { theme } from "@/lib/theme";
import { createTriageRunner } from "@/lib/triage";
import type { FetchLike } from "@/lib/triage/llm";
import { makeReport, jsonResponse } from "./helpers";

const input = {
  text: "Live wire hanging by the Stage 2 bus stop",
  categoryId: "safety",
  zoneId: "stage-2",
  landmark: "Bus stop",
};

function aiFetcher(payload: unknown) {
  const fn = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) =>
    jsonResponse({ candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] }),
  );
  return { fn, fetchImpl: fn as unknown as FetchLike };
}

describe("triage runner", () => {
  it("returns deterministic rules when AI is disabled", async () => {
    const run = createTriageRunner({ theme, env: { AI_PROVIDER: "disabled" } });
    const result = await run(input, []);
    expect(result.source).toBe("rules");
    expect(result.urgency).toBe("critical");
    expect(result.duplicateOf).toBeNull();
  });

  it("uses a valid AI result", async () => {
    const { fn, fetchImpl } = aiFetcher({
      title: "Live electrical wire at Stage 2 stop",
      urgency: "critical",
      rationale: "Exposed live wire next to a busy boarding point.",
      duplicateOf: null,
      confidence: 0.92,
    });
    const run = createTriageRunner({ theme, env: { GEMINI_API_KEY: "k" }, fetchImpl });
    const result = await run(input, []);

    expect(fn).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      source: "ai",
      title: "Live electrical wire at Stage 2 stop",
      urgency: "critical",
      duplicateOf: null,
    });
  });

  it("falls back to rules when AI returns an invalid shape", async () => {
    const { fetchImpl } = aiFetcher({ title: "x", urgency: "apocalyptic" });
    const run = createTriageRunner({ theme, env: { GEMINI_API_KEY: "k" }, fetchImpl });
    const result = await run(input, []);
    expect(result.source).toBe("rules");
    expect(result.title).toBeTruthy();
  });

  it("falls back to rules when the provider errors or times out", async () => {
    const fetchImpl = (async () => {
      throw new Error("network down");
    }) as unknown as FetchLike;
    const run = createTriageRunner({ theme, env: { GEMINI_API_KEY: "k" }, fetchImpl });
    await expect(run(input, [])).resolves.toMatchObject({ source: "rules" });
  });

  it("keeps AI duplicate matches inside the same zone and open statuses", async () => {
    const candidate = makeReport({ id: "existing", rawText: "Live wire down at Stage 2 stop" });
    const { fetchImpl } = aiFetcher({
      title: "Live wire at Stage 2",
      urgency: "critical",
      rationale: "Live wire reported again by another neighbor.",
      duplicateOf: "existing",
    });
    const run = createTriageRunner({ theme, env: { GEMINI_API_KEY: "k" }, fetchImpl });
    expect((await run(input, [candidate])).duplicateOf).toBe("existing");

    const outOfZone = makeReport({ id: "far-away", zoneId: "riverside" });
    expect((await run(input, [outOfZone])).duplicateOf).toBeNull();
  });

  it("drops unknown duplicate ids from the AI response", async () => {
    const { fetchImpl } = aiFetcher({
      title: "Live wire at Stage 2",
      urgency: "critical",
      rationale: "Live wire reported again by another neighbor.",
      duplicateOf: "not-a-real-id",
    });
    const run = createTriageRunner({ theme, env: { GEMINI_API_KEY: "k" }, fetchImpl });
    expect((await run(input, [])).duplicateOf).toBeNull();
  });

  it("sends resolved tickets out of the AI candidate list", async () => {
    const open = makeReport({ id: "open-one" });
    const resolved = makeReport({ id: "done-one", status: "resolved" });
    const { fn, fetchImpl } = aiFetcher({
      title: "Live wire at Stage 2",
      urgency: "critical",
      rationale: "Live wire reported again by another neighbor.",
      duplicateOf: null,
    });
    const run = createTriageRunner({ theme, env: { GEMINI_API_KEY: "k" }, fetchImpl });
    await run(input, [open, resolved]);

    const init = fn.mock.calls[0][1];
    const body = JSON.parse(String(init?.body));

    const userText = body.contents[0].parts[0].text as string;
    expect(userText).toContain("open-one");
    expect(userText).not.toContain("done-one");
  });
});
