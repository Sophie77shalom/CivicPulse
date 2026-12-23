import { describe, expect, it } from "vitest";
import {
  fieldErrorsFromZod,
  reportActionSchema,
  reportInputSchema,
  verifySchema,
} from "@/lib/domain/validation";

const valid = {
  categoryId: "safety",
  zoneId: "stage-2",
  landmark: " Bus stop ",
  text: "  Live wire hanging by the Stage 2 bus stop  ",
  photoDataUrl: null,
  reporterId: null,
};

describe("reportInputSchema", () => {
  it("trims text fields and normalizes empty landmarks", () => {
    const parsed = reportInputSchema.parse(valid);
    expect(parsed.text).toBe("Live wire hanging by the Stage 2 bus stop");
    expect(parsed.landmark).toBe("Bus stop");
    expect(reportInputSchema.parse({ ...valid, landmark: "   " }).landmark).toBeNull();
  });

  it("enforces the 280 character ceiling", () => {
    const result = reportInputSchema.safeParse({ ...valid, text: "a".repeat(281) });
    expect(result.success).toBe(false);
  });

  it("rejects non-image photo payloads", () => {
    expect(
      reportInputSchema.safeParse({ ...valid, photoDataUrl: "data:text/plain;base64,abc" }).success,
    ).toBe(false);
    expect(
      reportInputSchema.safeParse({
        ...valid,
        photoDataUrl: "data:image/webp;base64,AAAA",
      }).success,
    ).toBe(true);
  });

  it("reports the first message per field", () => {
    const result = reportInputSchema.safeParse({ ...valid, text: "short" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldErrorsFromZod(result.error)).toMatchObject({
        text: expect.stringContaining("10–280"),
      });
    }
  });

  it("defaults the channel to web and accepts sms", () => {
    expect(reportInputSchema.parse(valid).channel).toBe("web");
    expect(reportInputSchema.parse({ ...valid, channel: "sms" }).channel).toBe("sms");
    expect(reportInputSchema.safeParse({ ...valid, channel: "email" }).success).toBe(false);
  });

  it("accepts WhatsApp and a Swahili original", () => {
    const parsed = reportInputSchema.parse({
      ...valid,
      channel: "whatsapp",
      language: "sw",
    });
    expect(parsed).toMatchObject({ channel: "whatsapp", language: "sw" });
    expect(reportInputSchema.parse(valid).language).toBe("en");
    expect(reportInputSchema.safeParse({ ...valid, language: "fr" }).success).toBe(false);
  });
});

describe("verifySchema", () => {
  it("accepts still and fixed verdicts with a verifier token", () => {
    expect(verifySchema.parse({ verdict: "still", token: "neighbor-abc" })).toEqual({
      verdict: "still",
      token: "neighbor-abc",
    });
    expect(verifySchema.parse({ verdict: "fixed", token: "neighbor-xyz" })).toMatchObject({
      verdict: "fixed",
    });
  });

  it("rejects short tokens and unknown verdicts", () => {
    expect(verifySchema.safeParse({ verdict: "still", token: "short" }).success).toBe(false);
    expect(verifySchema.safeParse({ verdict: "broken", token: "neighbor-abc" }).success).toBe(
      false,
    );
  });
});

describe("reportActionSchema", () => {
  it("accepts claim, resolve, and reopen actions", () => {
    expect(reportActionSchema.parse({ type: "claim", actor: "Amina" })).toEqual({
      type: "claim",
      actor: "Amina",
    });
    expect(
      reportActionSchema.parse({ type: "resolve", note: "Replaced the broken cable today." }),
    ).toMatchObject({ type: "resolve" });
    expect(reportActionSchema.parse({ type: "reopen" })).toMatchObject({ type: "reopen" });
  });

  it("requires a meaningful resolution note", () => {
    expect(reportActionSchema.safeParse({ type: "resolve", note: "done" }).success).toBe(false);
  });

  it("accepts public updates and urgency overrides", () => {
    expect(
      reportActionSchema.parse({
        type: "update",
        actor: "Amina",
        note: "Crew is on site now; water back by 4pm.",
      }),
    ).toMatchObject({ type: "update", actor: "Amina" });
    expect(
      reportActionSchema.parse({
        type: "set_urgency",
        urgency: "high",
        reason: "Utility confirmed the line is live again.",
      }),
    ).toMatchObject({ type: "set_urgency", urgency: "high", actor: null });
  });

  it("rejects short notes and unknown urgency levels", () => {
    expect(reportActionSchema.safeParse({ type: "update", note: "short" }).success).toBe(false);
    expect(
      reportActionSchema.safeParse({
        type: "set_urgency",
        urgency: "urgent",
        reason: "A perfectly long reason for the change.",
      }).success,
    ).toBe(false);
    expect(
      reportActionSchema.safeParse({
        type: "set_urgency",
        urgency: "low",
        reason: "short",
      }).success,
    ).toBe(false);
  });

  it("accepts an optional after photo and rejects non-images", () => {
    const parsed = reportActionSchema.parse({
      type: "resolve",
      note: "Replaced the broken cable today.",
      afterPhotoDataUrl: "data:image/webp;base64,AAAA",
    });
    expect(parsed).toMatchObject({
      type: "resolve",
      afterPhotoDataUrl: "data:image/webp;base64,AAAA",
    });
    expect(
      reportActionSchema.safeParse({
        type: "resolve",
        note: "Replaced the broken cable today.",
        afterPhotoDataUrl: "data:text/plain;base64,AAAA",
      }).success,
    ).toBe(false);
    expect(
      reportActionSchema.parse({ type: "resolve", note: "Replaced the broken cable today." }),
    ).toMatchObject({ afterPhotoDataUrl: null });
  });
});
