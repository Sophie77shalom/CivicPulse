import { describe, expect, it, vi } from "vitest";
import { buildDispatchPacket } from "@/lib/dispatch/packet";
import { generateDispatchPacket } from "@/lib/dispatch/generate";
import { theme } from "@/lib/theme";
import type { FetchLike } from "@/lib/triage/llm";
import { jsonResponse, makeReport } from "./helpers";

const now = new Date("2026-11-20T10:00:00.000Z");

describe("buildDispatchPacket", () => {
  it("turns a ticket into an agency brief and a volunteer micro-brief", () => {
    const packet = buildDispatchPacket(
      makeReport({
        reportCount: 3,
        photoDataUrl: "data:image/webp;base64,AAAA",
        channel: "whatsapp",
      }),
      theme,
      now,
    );

    expect(packet).toMatchObject({
      ref: "CP-1001",
      source: "rules",
      neighbors: 3,
      urgencyLabel: "Critical",
      zoneLabel: "Stage 2 · Market Square",
      generatedAt: now.toISOString(),
    });
    expect(packet.agencySubject).toContain("[Critical]");
    expect(packet.agencySubject).toContain("CP-1001");
    expect(packet.agencyBody).toContain("Reported: 2h ago");
    expect(packet.agencyBody).toContain("3 neighbors");
    expect(packet.agencyBody).toContain("1 before photo is attached");
    expect(packet.agencyBody).toContain("/track?ref=CP-1001");
    expect(packet.volunteerBrief).toContain("3 volunteers");
    expect(packet.volunteerBrief).toContain("SAFETY: Critical");
  });

  it("scales volunteer need and keeps unknown categories safe", () => {
    const packet = buildDispatchPacket(
      makeReport({ reportCount: 9, categoryId: "safety", landmark: null }),
      theme,
      now,
    );
    expect(packet.neighbors).toBe(9);
    expect(packet.volunteerBrief).toContain("4 volunteers");
    expect(packet.agencyBody).toContain("Location: Stage 2");
    expect(packet.agencyBody).not.toContain("— null");
  });
});

describe("generateDispatchPacket", () => {
  it("uses the deterministic template when AI is not configured", async () => {
    const packet = await generateDispatchPacket(makeReport(), theme, { env: {} });
    expect(packet.source).toBe("rules");
    expect(packet.agencyBody).toContain("INCIDENT BRIEF");
  });

  it("rewrites both outputs when the model answers with valid JSON", async () => {
    const agency = "Incident CP-1001: live wire at the Stage 2 stop. Priority critical. Requesting an immediate utility crew.";
    const volunteer = "• NEED: 2 volunteers with gloves and a torch.\n• DO: Keep people back.\n• SAFETY: Do not touch the wire.";
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        candidates: [
          {
            content: { parts: [{ text: JSON.stringify({ agency, volunteer }) }] },
          },
        ],
      }),
    ) as unknown as FetchLike;

    const packet = await generateDispatchPacket(makeReport(), theme, {
      env: { GEMINI_API_KEY: "test-key" },
      fetchImpl,
      now,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(packet).toMatchObject({
      source: "ai",
      agencyBody: agency,
      volunteerBrief: volunteer,
      ref: "CP-1001",
    });
  });

  it("falls back to the template when the model breaks", async () => {
    const packet = await generateDispatchPacket(makeReport(), theme, {
      env: { GEMINI_API_KEY: "test-key" },
      fetchImpl: vi.fn(async () => {
        throw new Error("network down");
      }) as unknown as FetchLike,
    });
    expect(packet.source).toBe("rules");
  });
});
