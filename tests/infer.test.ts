import { describe, expect, it } from "vitest";
import { theme } from "@/lib/theme";
import { inferRouting } from "@/lib/triage/infer";

describe("inferRouting", () => {
  it("routes a water supply message to supplies and Northgate", () => {
    const routing = inferRouting(
      "water point at northgate is empty, families waiting",
      theme,
    );
    expect(routing).toMatchObject({
      categoryId: "supplies",
      zoneId: "northgate",
    });
    expect(routing.categoryMatch).toBeTruthy();
    expect(routing.zoneMatch).toBeTruthy();
  });

  it("routes road defects to infrastructure in the right ward", () => {
    const routing = inferRouting(
      "Big pothole on Maple Street bike lane near the clinic",
      theme,
    );
    expect(routing.categoryId).toBe("infrastructure");
    expect(routing.zoneId).toBe("elm");
  });

  it("matches inflected keywords such as flooded", () => {
    const routing = inferRouting("The 4th ave underpass is flooded again", theme);
    expect(routing.categoryId).toBe("infrastructure");
    expect(routing.zoneId).toBe("riverside");
  });

  it("routes accessibility messages by ramp or lift", () => {
    expect(inferRouting("Ramp at the library north door is blocked", theme)).toMatchObject({
      categoryId: "accessibility",
      zoneId: "elm",
    });
    expect(
      inferRouting("The lift at Northgate accessible entrance is broken", theme).categoryId,
    ).toBe("accessibility");
  });

  it("is case insensitive and honours word boundaries", () => {
    expect(inferRouting("GAS LEAK AT NORTHGATE", theme)).toMatchObject({
      categoryId: "safety",
      zoneId: "northgate",
    });
    const helmet = inferRouting("My helmet fell near the crossing", theme);
    expect(helmet.zoneId).toBe("stage-2");
    expect(helmet.zoneId).not.toBe("elm");
  });

  it("returns nulls when no keyword matches", () => {
    const routing = inferRouting("Everything is calm on my street today", theme);
    expect(routing).toMatchObject({
      categoryId: null,
      zoneId: null,
      categoryMatch: null,
      zoneMatch: null,
    });
  });
});
