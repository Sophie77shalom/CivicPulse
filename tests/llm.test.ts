import { describe, expect, it, vi } from "vitest";
import {
  requestLlmTriage,
  resolveLlmConfig,
  type FetchLike,
  type LlmConfig,
} from "@/lib/triage/llm";
import { jsonResponse } from "./helpers";

const prompt = { system: "You triage civic reports.", user: "Report text" };

function geminiBody(payload: unknown): unknown {
  return {
    candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
  };
}

describe("resolveLlmConfig", () => {
  it("stays disabled when no provider key exists", () => {
    expect(resolveLlmConfig({})).toBeNull();
  });

  it("prefers Gemini by default and applies the 4s budget", () => {
    const config = resolveLlmConfig({ GEMINI_API_KEY: "g-key" });
    expect(config).toMatchObject({
      provider: "gemini",
      model: "gemini-2.5-flash",
      timeoutMs: 4000,
    });
  });

  it("honors explicit provider selection and model overrides", () => {
    const config = resolveLlmConfig({
      AI_PROVIDER: "openai",
      OPENAI_API_KEY: "o-key",
      GEMINI_API_KEY: "g-key",
      OPENAI_MODEL: "gpt-test",
    });
    expect(config).toMatchObject({ provider: "openai", model: "gpt-test" });
  });

  it("can be disabled explicitly", () => {
    expect(resolveLlmConfig({ AI_PROVIDER: "off", GEMINI_API_KEY: "g" })).toBeNull();
  });

  it("clamps too-small timeouts back to the default", () => {
    expect(resolveLlmConfig({ GEMINI_API_KEY: "g", TRIAGE_TIMEOUT_MS: "50" })?.timeoutMs).toBe(
      4000,
    );
    expect(resolveLlmConfig({ GEMINI_API_KEY: "g", TRIAGE_TIMEOUT_MS: "9000" })?.timeoutMs).toBe(
      9000,
    );
  });
});

describe("requestLlmTriage", () => {
  const config: LlmConfig = {
    provider: "gemini",
    apiKey: "test-key",
    model: "gemini-2.5-flash",
    timeoutMs: 4000,
  };

  it("calls Gemini with the API key header and parses its JSON", async () => {
    const payload = { title: "Live wire", urgency: "critical", rationale: "Hazard" };
    const fetchImpl = vi.fn(async () => jsonResponse(geminiBody(payload))) as unknown as FetchLike;

    const result = await requestLlmTriage(config, prompt, fetchImpl);

    expect(result).toEqual(payload);
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toContain("gemini-2.5-flash:generateContent");
    expect((init as RequestInit).headers).toMatchObject({ "x-goog-api-key": "test-key" });
  });

  it("parses fenced JSON responses", async () => {
    const fetchImpl = (async () =>
      jsonResponse({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: '```json\n{"title":"Fixed","urgency":"low","rationale":"Routine"}\n```',
                },
              ],
            },
          },
        ],
      })) as unknown as FetchLike;

    await expect(requestLlmTriage(config, prompt, fetchImpl)).resolves.toMatchObject({
      title: "Fixed",
    });
  });

  it("supports the OpenAI chat completions shape", async () => {
    const fetchImpl = (async () =>
      jsonResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({ title: "Drain", urgency: "high", rationale: "Blocked" }),
            },
          },
        ],
      })) as unknown as FetchLike;

    const result = await requestLlmTriage({ ...config, provider: "openai" }, prompt, fetchImpl);
    expect(result).toMatchObject({ title: "Drain", urgency: "high" });
  });

  it("throws on non-2xx responses", async () => {
    const fetchImpl = (async () => jsonResponse({ error: "quota" }, 429)) as unknown as FetchLike;
    await expect(requestLlmTriage(config, prompt, fetchImpl)).rejects.toThrow(/HTTP 429/);
  });

  it("throws when the body is not valid JSON", async () => {
    const fetchImpl = (async () =>
      jsonResponse({ candidates: [{ content: { parts: [{ text: "not json" }] } }] })) as unknown as FetchLike;
    await expect(requestLlmTriage(config, prompt, fetchImpl)).rejects.toThrow();
  });

  it("aborts a hanging request when the timeout fires", async () => {
    const fetchImpl = ((_url: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as unknown as FetchLike;

    await expect(
      requestLlmTriage({ ...config, timeoutMs: 25 }, prompt, fetchImpl),
    ).rejects.toThrow(/aborted/);
  });
});
