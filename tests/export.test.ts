import { describe, expect, it } from "vitest";
import { CSV_HEADERS, csvCell, reportsToCsv, toCsv } from "@/lib/export/csv";
import { makeReport } from "./helpers";

describe("csvCell", () => {
  it("neutralizes spreadsheet formulas", () => {
    expect(csvCell("=cmd|' /C calc'!A0").startsWith("'=")).toBe(true);
    expect(csvCell("+254700000000")).toBe("'+254700000000");
    expect(csvCell("-5.0")).toBe("'-5.0");
    expect(csvCell("@SUM(A1:A9)")).toBe("'@SUM(A1:A9)");
    expect(csvCell("\tTabbed")).toBe("'\tTabbed");
  });

  it("quotes commas, quotes and newlines", () => {
    expect(csvCell('hello, "world"')).toBe('"hello, ""world"""');
    expect(csvCell("line one\nline two")).toBe('"line one\nline two"');
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(3)).toBe("3");
  });
});

describe("reportsToCsv", () => {
  const labels = {
    category: (id: string) => (id === "safety" ? "Safety hazard" : id),
    zone: (id: string) => (id === "stage-2" ? "Stage 2 · Market Square" : id),
  };

  it("writes a header row and skips merged duplicates", () => {
    const csv = reportsToCsv(
      [
        makeReport({ ref: "CP-1001", verifications: [{ token: "a", verdict: "fixed", at: "2026-11-20T09:00:00.000Z" }] }),
        makeReport({ id: "report-2", ref: "CP-1002", status: "merged", duplicateOf: "report-1" }),
      ],
      labels,
    );
    const rows = csv.trimEnd().split("\r\n");
    expect(rows[0]).toBe(CSV_HEADERS.join(","));
    expect(rows).toHaveLength(2);
    expect(rows[1]).toContain("CP-1001");
    expect(rows[1]).toContain("Safety hazard");
    expect(rows[1]).toContain("Stage 2 · Market Square");
    expect(csv).not.toContain("CP-1002");
  });

  it("quotes a resolution note with commas and protects formula titles", () => {
    const csv = reportsToCsv(
      [
        makeReport({
          id: "report-3",
          ref: "CP-1003",
          status: "resolved",
          title: "=HYPERLINK(\"http://bad\")",
          resolutionNote: "Cleared the drain, reopened the path.",
          resolvedAt: "2026-11-20T09:00:00.000Z",
        }),
      ],
      labels,
    );
    expect(csv).toContain(`"'=HYPERLINK(""http://bad"")"`);
    expect(csv).toContain('"Cleared the drain, reopened the path."');
  });

  it("joins rows with CRLF and ends with a newline", () => {
    expect(toCsv([["a", "b"], ["c", "d"]])).toBe("a,b\r\nc,d\r\n");
  });

  it("includes the promised follow-up date", () => {
    const csv = reportsToCsv(
      [makeReport({ ref: "CP-1004", followUpOn: "2026-11-25" })],
      labels,
    );
    const [header, row] = csv.trimEnd().split("\r\n");
    const columns = header.split(",");
    expect(columns[columns.indexOf("follow_up_on")]).toBe("follow_up_on");
    expect(row.split(",")[columns.indexOf("follow_up_on")]).toBe("2026-11-25");
  });
});
