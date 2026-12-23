import { countVerifications } from "@/lib/domain/types";
import type { Report } from "@/lib/domain/types";

const FORMULA_START = /^[=+\-@\t\r]/;

/** CSV cell that cannot be executed as a spreadsheet formula. */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(rows: readonly (readonly unknown[])[]): string {
  return `${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export const CSV_HEADERS = [
  "ref",
  "status",
  "urgency",
  "category",
  "zone",
  "landmark",
  "channel",
  "language",
  "report_count",
  "title",
  "report",
  "assignee",
  "created_at",
  "first_response_at",
  "resolved_at",
  "follow_up_on",
  "resolution_note",
  "community_fixed",
  "community_still",
  "last_still_at",
] as const;

export function reportsToCsv(
  reports: readonly Report[],
  labels: { category: (id: string) => string; zone: (id: string) => string },
): string {
  const rows = reports
    .filter((report) => report.status !== "merged")
    .map((report) => {
      const community = countVerifications(report);
      return [
        report.ref,
        report.status,
        report.urgency,
        labels.category(report.categoryId),
        labels.zone(report.zoneId),
        report.landmark,
        report.channel,
        report.language,
        report.reportCount,
        report.title,
        report.rawText,
        report.assignee,
        report.createdAt,
        report.firstResponseAt,
        report.resolvedAt,
        report.followUpOn,
        report.resolutionNote,
        community.fixedCount,
        community.stillCount,
        report.lastStillAt,
      ];
    });
  return toCsv([CSV_HEADERS, ...rows]);
}
