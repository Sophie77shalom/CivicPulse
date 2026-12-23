import { describe, expect, it } from "vitest";
import { proofCardSvg, wrapText, xml } from "@/lib/share/card";
import { theme } from "@/lib/theme";
import { makeReport } from "./helpers";

describe("proofCardSvg", () => {
  const report = makeReport({
    status: "resolved",
    urgency: "high",
    reportCount: 5,
    resolvedAt: "2026-11-20T09:30:00.000Z",
    resolutionNote: "Cleared the culvert, reopened the path & added lighting.",
    afterPhotoDataUrl: "data:image/webp;base64,AAAA",
    title: "Footbridge <blocked> & flooded",
  });

  it("renders a shareable 1200×630 SVG with escaped content", () => {
    const svg = proofCardSvg(report, theme, "https://civic.example/");
    expect(svg.startsWith("<?xml")).toBe(true);
    expect(svg).toContain('width="1200"');
    expect(svg).toContain('height="630"');
    expect(svg).toContain("CP-1001");
    expect(svg).toContain("5 neighbors reporting");
    expect(svg).toContain("HIGH");
    expect(svg).toContain("Footbridge &lt;blocked&gt; &amp;");
    expect(svg).toContain("flooded");
    expect(svg).not.toContain("<blocked>");
    expect(svg).toContain("reopened the path &amp; added");
    expect(svg).toContain('href="data:image/webp;base64,AAAA"');
    expect(svg).toContain("https://civic.example/track?ref=CP-1001");
    expect(svg).toContain("from report to fix");
  });

  it("falls back to a check graphic when no photo exists", () => {
    const svg = proofCardSvg(
      makeReport({ status: "resolved", resolvedAt: "2026-11-20T09:30:00.000Z" }),
      theme,
      "http://localhost:3000",
    );
    expect(svg).not.toContain("<image");
    expect(svg).toContain("Resolution logged");
  });
});

describe("wrapText", () => {
  it("wraps words and adds an ellipsis when the budget runs out", () => {
    const lines = wrapText("Live wire hanging by the Stage 2 bus stop", 12, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("…")).toBe(true);
  });

  it("keeps short text on one line", () => {
    expect(wrapText("Water point empty", 30, 2)).toEqual(["Water point empty"]);
  });
});

describe("xml", () => {
  it("escapes markup characters", () => {
    expect(xml(`<A & "B" 'C'>`)).toBe("&lt;A &amp; &quot;B&quot; &apos;C&apos;&gt;");
  });
});
