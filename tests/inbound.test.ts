import { describe, expect, it } from "vitest";
import {
  buildTwiml,
  detectLanguage,
  escapeXml,
  parseInboundMessage,
  receiptForSubmitted,
  receiptForTrack,
  trackCommandRef,
} from "@/lib/intake/inbound";
import { theme } from "@/lib/theme";
import { makeReport } from "./helpers";

describe("parseInboundMessage", () => {
  it("accepts a simple JSON body", () => {
    expect(
      parseInboundMessage({
        text: "Water pipe burst outside the clinic",
        from: "+254700000000",
        channel: "whatsapp",
      }),
    ).toEqual({
      text: "Water pipe burst outside the clinic",
      from: "+254700000000",
      channel: "whatsapp",
    });
  });

  it("accepts Twilio form fields and defaults to SMS", () => {
    expect(
      parseInboundMessage({ Body: "Live wire at the market", From: "+254711111111" }),
    ).toEqual({
      text: "Live wire at the market",
      from: "+254711111111",
      channel: "sms",
    });
  });

  it("rejects empty payloads and caps the text at 280 characters", () => {
    expect(parseInboundMessage(null)).toBeNull();
    expect(parseInboundMessage({})).toBeNull();
    expect(parseInboundMessage({ text: "   " })).toBeNull();
    expect(parseInboundMessage({ text: "a".repeat(400) })?.text).toHaveLength(280);
  });
});

describe("language and commands", () => {
  it("detects Swahili from common civic words", () => {
    expect(detectLanguage("Maji yanapita kwenye mtaro hapa Riverside")).toBe("sw");
    expect(detectLanguage("Live wire hanging over the bus stop")).toBe("en");
  });

  it("extracts TRACK and STATUS commands", () => {
    expect(trackCommandRef("TRACK CP-2201")).toBe("CP-2201");
    expect(trackCommandRef("  status   2201 ")).toBe("2201");
    expect(trackCommandRef("Live wire at the market")).toBeNull();
  });
});

describe("receipts", () => {
  const origin = "https://civic.example/";

  it("replies with a tracking code and link for a new report", () => {
    const reply = receiptForSubmitted(
      { ref: "CP-2201", urgency: "critical", merged: false, reportCount: 1 },
      theme,
      origin,
    );
    expect(reply).toContain("CP-2201 logged (Critical)");
    expect(reply).toContain("https://civic.example/track?ref=CP-2201");
    expect(reply).toContain("Reply TRACK CP-2201");
  });

  it("acknowledges a merged duplicate and reports status", () => {
    const merged = receiptForSubmitted(
      { ref: "CP-2201", urgency: "high", merged: true, reportCount: 4 },
      theme,
      origin,
    );
    expect(merged).toContain("4 neighbors reporting");

    const open = receiptForTrack(
      {
        report: makeReport({ reportCount: 2 }),
        requestedRef: "CP-1001",
        mergedFromRefs: [],
        mergedSummary: null,
      },
      theme,
      origin,
    );
    expect(open).toContain("CP-1001 is open (Critical)");
    expect(open).toContain("2 neighbors reporting");

    const resolved = receiptForTrack(
      {
        report: makeReport({
          status: "resolved",
          resolutionNote: "Cable replaced and tested.",
        }),
        requestedRef: "CP-1001",
        mergedFromRefs: [],
        mergedSummary: null,
      },
      theme,
      origin,
    );
    expect(resolved).toContain("is resolved");
    expect(resolved).toContain("Note: Cable replaced and tested.");
  });

  it("switches receipts to Swahili when the resident wrote in Swahili", () => {
    const submitted = receiptForSubmitted(
      { ref: "CP-2201", urgency: "high", merged: false, reportCount: 1 },
      theme,
      origin,
      "sw",
    );
    expect(submitted).toContain("CP-2201 imepokelewa (juu)");
    expect(submitted).toContain("Mratibu anaiona kwenye ubao sasa.");
    expect(submitted).toContain("Jibu TRACK CP-2201");

    const open = receiptForTrack(
      {
        report: makeReport({ language: "sw", status: "open", reportCount: 2 }),
        requestedRef: "CP-1001",
        mergedFromRefs: [],
        mergedSummary: null,
      },
      theme,
      origin,
      "sw",
    );
    expect(open).toContain("CP-1001 iko wazi (hatari kubwa)");
    expect(open).toContain("Wananchi 2 wameripoti.");

    const resolved = receiptForTrack(
      {
        report: makeReport({
          language: "sw",
          status: "resolved",
          resolutionNote: "Mfereji umesafishwa na kikundi cha wajitolea.",
        }),
        requestedRef: "CP-1001",
        mergedFromRefs: [],
        mergedSummary: null,
      },
      theme,
      origin,
      "sw",
    );
    expect(resolved).toContain("CP-1001 imetatuliwa");
    expect(resolved).toContain("Maelezo: Mfereji umesafishwa");
  });

  it("escapes XML and builds valid TwiML", () => {
    expect(escapeXml(`<A & "B" 'C'>`)).toBe("&lt;A &amp; &quot;B&quot; &apos;C&apos;&gt;");
    const twiml = buildTwiml("Track: <link> & more");
    expect(twiml.startsWith("<?xml")).toBe(true);
    expect(twiml).toContain("&lt;link&gt; &amp; more");
  });
});
