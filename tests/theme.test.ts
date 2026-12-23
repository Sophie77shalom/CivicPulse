import { describe, expect, it } from "vitest";
import rawConfig from "@/config/themeConfig.json";
import { parseTheme } from "@/lib/theme/schema";

function cloneConfig() {
  return structuredClone(rawConfig);
}

describe("theme schema", () => {
  it("accepts the shipped theme config", () => {
    const theme = parseTheme(cloneConfig());
    expect(theme.categories.length).toBeGreaterThanOrEqual(2);
    expect(theme.zones.length).toBeGreaterThanOrEqual(2);
    expect(theme.seed.length).toBeGreaterThan(0);
    for (const category of theme.categories) {
      expect(category.keywords.length).toBeGreaterThan(0);
    }
    for (const zone of theme.zones) {
      expect(zone.keywords.length).toBeGreaterThan(0);
    }
  });

  it("ships increasing first-response targets", () => {
    const { critical, high, medium, low } = parseTheme(cloneConfig()).urgency;
    expect(critical.responseMinutes).toBeLessThan(high.responseMinutes);
    expect(high.responseMinutes).toBeLessThan(medium.responseMinutes);
    expect(medium.responseMinutes).toBeLessThan(low.responseMinutes);
  });

  it("ships a team roster that covers seed assignees", () => {
    const theme = parseTheme(cloneConfig());
    expect(theme.team.length).toBeGreaterThanOrEqual(2);
    const names = new Set(theme.team.map((member) => member.name));
    for (const seed of theme.seed) {
      if (seed.assignee) expect(names.has(seed.assignee)).toBe(true);
    }
  });

  it("rejects duplicate team members", () => {
    const config = cloneConfig();
    config.team[1].name = config.team[0].name;
    expect(() => parseTheme(config)).toThrow(/Duplicate team member/);
  });

  it("rejects a seed assignee who is not on the roster", () => {
    const config = cloneConfig();
    (config.seed[0] as { assignee?: string }).assignee = "Ghost";
    expect(() => parseTheme(config)).toThrow(/Unknown assignee/);
  });

  it("rejects duplicate category ids", () => {
    const config = cloneConfig();
    config.categories[1].id = config.categories[0].id;
    expect(() => parseTheme(config)).toThrow(/Duplicate category id/);
  });

  it("rejects a seed ticket pointing at a missing zone", () => {
    const config = cloneConfig();
    config.seed[0].zoneId = "atlantis";
    expect(() => parseTheme(config)).toThrow(/Unknown zone/);
  });

  it("requires in-progress seeds to have an assignee and first response", () => {
    const config = cloneConfig();
    const seed = config.seed.find((item) => item.status === "in_progress");
    expect(seed).toBeDefined();
    delete seed?.assignee;
    expect(() => parseTheme(config)).toThrow(/assignee/);
  });

  it("requires resolved seeds to have a resolution note", () => {
    const config = cloneConfig();
    const seed = config.seed.find((item) => item.status === "resolved");
    expect(seed).toBeDefined();
    if (seed) delete seed.resolutionNote;
    expect(() => parseTheme(config)).toThrow(/resolution note/);
  });

  it("rejects duplicate seed refs", () => {
    const config = cloneConfig();
    config.seed[1].ref = config.seed[0].ref;
    expect(() => parseTheme(config)).toThrow(/Duplicate seed ref/);
  });
});
