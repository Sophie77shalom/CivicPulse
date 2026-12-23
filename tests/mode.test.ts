import { basename } from "node:path";
import { describe, expect, it } from "vitest";
import {
  dataFileName,
  modeCookie,
  modeMeta,
  normalizeMode,
  resolveMode,
  safeNextPath,
} from "@/lib/mode";
import { resolveDataFilePath } from "@/lib/reports/factory";

describe("workspace mode", () => {
  it("normalizes known modes and rejects everything else", () => {
    expect(normalizeMode("demo")).toBe("demo");
    expect(normalizeMode(" LIVE ")).toBe("live");
    expect(normalizeMode("staging")).toBeNull();
    expect(normalizeMode(null)).toBeNull();
  });

  it("prefers the cookie, then the env default, then demo", () => {
    expect(resolveMode("live", { CIVICPULSE_MODE: "demo" })).toBe("live");
    expect(resolveMode(undefined, { CIVICPULSE_MODE: "live" })).toBe("live");
    expect(resolveMode("nonsense", { CIVICPULSE_MODE: "nonsense" })).toBe("demo");
    expect(resolveMode(undefined, {})).toBe("demo");
  });

  it("keeps demo and live in separate files", () => {
    expect(dataFileName("demo")).toBe("reports.json");
    expect(dataFileName("live")).toBe("reports.live.json");
    expect(
      basename(resolveDataFilePath({ CIVICPULSE_DATA_DIR: "/tmp/store" }, "live")),
    ).toBe("reports.live.json");
    expect(
      basename(resolveDataFilePath({ CIVICPULSE_DATA_DIR: "/tmp/store" }, "demo")),
    ).toBe("reports.json");
  });

  it("describes the seeded versus real workspace", () => {
    expect(modeMeta("demo").seeded).toBe(true);
    expect(modeMeta("live").seeded).toBe(false);
    expect(modeMeta("demo").heading).not.toBe(modeMeta("live").heading);
  });

  it("rejects redirects that leave the site", () => {
    expect(safeNextPath("/board?filter=mine")).toBe("/board?filter=mine");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("/ok\\evil")).toBe("/");
    expect(safeNextPath(null, "/dashboard")).toBe("/dashboard");
  });

  it("uses a long-lived HttpOnly cookie", () => {
    const cookie = modeCookie("live");
    expect(cookie.name).toBe("civicpulse_mode");
    expect(cookie.value).toBe("live");
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe("lax");
    expect(cookie.path).toBe("/");
    expect(cookie.maxAge).toBeGreaterThan(60 * 60 * 24 * 300);
  });
});
