import { describe, expect, it } from "vitest";
import { theme } from "@/lib/theme";
import { findRuleDuplicate, normalizeTitle, ruleUrgency } from "@/lib/triage/rules";
import { tokenSimilarity, tokenize } from "@/lib/triage/similarity";
import { makeReport } from "./helpers";

const baseInput = {
  categoryId: "safety",
  zoneId: "stage-2",
  landmark: null,
};

describe("token similarity", () => {
  it("drops stopwords and normalizes plurals", () => {
    expect(tokenize("The wires are down near the bus")).toEqual(["wire", "down", "bus"]);
  });

  it("scores paraphrases of the same issue highly", () => {
    const score = tokenSimilarity(
      "Live wire hanging by the Stage 2 bus stop",
      "Hanging live wire at the bus stop in Stage 2",
    );
    expect(score).toBeGreaterThanOrEqual(0.55);
  });

  it("keeps unrelated issues apart", () => {
    const score = tokenSimilarity(
      "Bin overflowing behind the market",
      "Ramp blocked at the clinic entrance",
    );
    expect(score).toBeLessThan(0.2);
  });

  it("returns zero when one side has no meaningful tokens", () => {
    expect(tokenSimilarity("the and of", "live wire down")).toBe(0);
  });
});

describe("normalizeTitle", () => {
  it("removes lead-ins, collapses whitespace and trims punctuation", () => {
    expect(normalizeTitle("  there's a   live WIRE down!!! ")).toBe("A live WIRE down");
  });

  it("falls back for blank input", () => {
    expect(normalizeTitle("   ")).toBe("Untitled report");
  });

  it("truncates long text on a word boundary", () => {
    const title = normalizeTitle(
      "Live wire hanging dangerously low over the Stage 2 bus stop near the market entrance and the school gate",
    );
    expect(title.length).toBeLessThanOrEqual(91);
    expect(title.endsWith("…")).toBe(true);
  });
});

describe("rule urgency", () => {
  it("flags critical life-safety keywords first", () => {
    const result = ruleUrgency(theme, {
      ...baseInput,
      text: "Gas leak near the water point, strong gas smell",
    });
    expect(result.urgency).toBe("critical");
    expect(result.matched).toBe("gas leak");
  });

  it("uses high keywords for serious disruptions", () => {
    const result = ruleUrgency(theme, {
      ...baseInput,
      text: "Water main burst and the drain is overflowing",
    });
    expect(result.urgency).toBe("high");
  });

  it("uses low keywords for routine nuisances", () => {
    const result = ruleUrgency(theme, {
      ...baseInput,
      text: "Fresh graffiti appeared on the faded sign again",
    });
    expect(result.urgency).toBe("low");
  });

  it("defaults to medium", () => {
    const result = ruleUrgency(theme, {
      ...baseInput,
      text: "Street light flickers every evening",
    });
    expect(result.urgency).toBe("medium");
    expect(result.matched).toBeNull();
  });
});

describe("rule duplicate detection", () => {
  it("matches same category and zone candidates above the threshold", () => {
    const candidate = makeReport({ id: "existing", rawText: "Live wire hanging by the Stage 2 bus stop" });
    const match = findRuleDuplicate(
      theme,
      { ...baseInput, text: "Hanging live wire at the Stage 2 bus stop" },
      [candidate],
    );
    expect(match?.report.id).toBe("existing");
  });

  it("ignores other categories, other zones, and resolved tickets", () => {
    const input = { ...baseInput, text: "Live wire hanging by the Stage 2 bus stop" };
    const wrongCategory = makeReport({ id: "a", categoryId: "infrastructure" });
    const wrongZone = makeReport({ id: "b", zoneId: "riverside" });
    const resolved = makeReport({ id: "c", status: "resolved" });
    expect(findRuleDuplicate(theme, input, [wrongCategory, wrongZone, resolved])).toBeNull();
  });
});
