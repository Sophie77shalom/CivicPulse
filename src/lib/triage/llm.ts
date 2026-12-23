import { z } from "zod";
import { URGENCIES } from "@/lib/domain/constants";

export type FetchLike = typeof fetch;

export type LlmConfig = {
  provider: "gemini" | "openai";
  apiKey: string;
  model: string;
  timeoutMs: number;
};

export const aiTriageSchema = z.object({
  title: z.string().min(3).max(200),
  urgency: z.enum(URGENCIES),
  rationale: z.string().min(5).max(400),
  duplicateOf: z.string().max(120).nullable().optional(),
  confidence: z.number().min(0).max(1).optional(),
});

export type AiTriagePayload = z.infer<typeof aiTriageSchema>;

const DEFAULT_TIMEOUT_MS = 4000;

export function resolveLlmConfig(
  env: Record<string, string | undefined> = process.env,
): LlmConfig | null {
  const requested = (env.AI_PROVIDER ?? "auto").trim().toLowerCase();
  const parsedTimeout = Number(env.TRIAGE_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(parsedTimeout) && parsedTimeout >= 500 ? parsedTimeout : DEFAULT_TIMEOUT_MS;

  if (requested === "disabled" || requested === "none" || requested === "off") return null;

  const geminiKey = env.GEMINI_API_KEY?.trim();
  const openAiKey = env.OPENAI_API_KEY?.trim();

  const gemini: LlmConfig | null = geminiKey
    ? {
        provider: "gemini",
        apiKey: geminiKey,
        model: env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
        timeoutMs,
      }
    : null;

  const openai: LlmConfig | null = openAiKey
    ? {
        provider: "openai",
        apiKey: openAiKey,
        model: env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
        timeoutMs,
      }
    : null;

  if (requested === "gemini") return gemini;
  if (requested === "openai") return openai;
  return gemini ?? openai;
}

function extractGeminiText(payload: unknown): string | null {
  const data = payload as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const parts = data.candidates?.[0]?.content?.parts;
  if (!parts?.length) return null;
  return parts.map((part) => part.text ?? "").join("") || null;
}

function extractOpenAiText(payload: unknown): string | null {
  const data = payload as { choices?: Array<{ message?: { content?: string | null } }> };
  return data.choices?.[0]?.message?.content ?? null;
}

function parseJsonLoose(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  return JSON.parse(cleaned);
}

export async function requestLlmJson(
  config: LlmConfig,
  prompt: { system: string; user: string },
  fetchImpl: FetchLike = fetch,
  maxOutputTokens = 600,
): Promise<unknown> {
  const signal = AbortSignal.timeout(config.timeoutMs);

  if (config.provider === "gemini") {
    const model = config.model.replace(/^models\//, "");
    const response = await fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        signal,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": config.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: prompt.system }] },
          contents: [{ role: "user", parts: [{ text: prompt.user }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            maxOutputTokens,
          },
        }),
      },
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Gemini HTTP ${response.status}${detail ? `: ${detail.slice(0, 180)}` : ""}`);
    }

    const text = extractGeminiText(await response.json());
    if (!text) throw new Error("Gemini returned an empty candidate.");
    return parseJsonLoose(text);
  }

  const response = await fetchImpl("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.2,
      max_tokens: maxOutputTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.user },
      ],
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`OpenAI HTTP ${response.status}${detail ? `: ${detail.slice(0, 180)}` : ""}`);
  }

  const text = extractOpenAiText(await response.json());
  if (!text) throw new Error("OpenAI returned an empty message.");
  return parseJsonLoose(text);
}

export async function requestLlmTriage(
  config: LlmConfig,
  prompt: { system: string; user: string },
  fetchImpl: FetchLike = fetch,
): Promise<unknown> {
  return requestLlmJson(config, prompt, fetchImpl);
}

export function cleanTitle(raw: string, maxLength = 110): string {
  const cleaned = raw
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["“']|["”']$/g, "")
    .replace(/[.!?;,\s]+$/u, "");
  if (!cleaned) return "";
  if (cleaned.length <= maxLength) return cleaned;
  const cut = cleaned.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export function cleanRationale(raw: string, maxLength = 220): string {
  return raw.replace(/^["“']|["”']$/g, "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}
