import { sortForBoard } from "@/lib/domain/priority";
import { minutesBetween } from "@/lib/domain/time";
import type { Report } from "@/lib/domain/types";
import type { Theme } from "@/lib/theme/schema";

type ZoneTheme = Pick<Theme, "zones" | "categories" | "urgency">;

export type ZoneSla = {
  total: number;
  met: number;
  missed: number;
  rate: number | null;
};

export type ZoneCategoryRow = {
  categoryId: string;
  label: string;
  total: number;
  open: number;
  resolved: number;
};

export type ZoneReport = {
  zoneId: string;
  label: string;
  hint: string;
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  criticalOpen: number;
  neighbors: number;
  resolutionRate: number;
  avgFirstResponseMinutes: number | null;
  avgResolutionMinutes: number | null;
  responseSla: ZoneSla;
  byCategory: ZoneCategoryRow[];
  openTickets: Report[];
  recentFixes: Report[];
  lastActivityAt: string | null;
};

function average(values: number[]): number | null {
  return values.length
    ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
    : null;
}

function responseSla(reports: readonly Report[], theme: ZoneTheme): ZoneSla {
  const responded = reports.filter((report) => report.firstResponseAt);
  const met = responded.filter(
    (report) =>
      minutesBetween(report.createdAt, report.firstResponseAt as string) <=
      theme.urgency[report.urgency].responseMinutes,
  ).length;
  return {
    total: responded.length,
    met,
    missed: responded.length - met,
    rate: responded.length ? Math.round((met / responded.length) * 100) : null,
  };
}

export function buildZoneReport(
  reports: readonly Report[],
  theme: ZoneTheme,
  zoneId: string,
): ZoneReport | null {
  const zone = theme.zones.find((item) => item.id === zoneId);
  if (!zone) return null;

  const visible = reports.filter(
    (report) => report.status !== "merged" && report.zoneId === zoneId,
  );
  const active = visible.filter(
    (report) => report.status === "open" || report.status === "in_progress",
  );
  const resolved = visible.filter((report) => report.status === "resolved");

  const firstResponses = visible
    .filter((report) => report.firstResponseAt)
    .map((report) => minutesBetween(report.createdAt, report.firstResponseAt as string));
  const resolutionTimes = resolved
    .filter((report) => report.resolvedAt)
    .map((report) => minutesBetween(report.createdAt, report.resolvedAt as string));

  return {
    zoneId,
    label: zone.label,
    hint: zone.hint,
    total: visible.length,
    open: visible.filter((report) => report.status === "open").length,
    inProgress: visible.filter((report) => report.status === "in_progress").length,
    resolved: resolved.length,
    criticalOpen: active.filter((report) => report.urgency === "critical").length,
    neighbors: visible.reduce((sum, report) => sum + report.reportCount, 0),
    resolutionRate: visible.length ? Math.round((resolved.length / visible.length) * 100) : 0,
    avgFirstResponseMinutes: average(firstResponses),
    avgResolutionMinutes: average(resolutionTimes),
    responseSla: responseSla(visible, theme),
    byCategory: theme.categories
      .map((category) => {
        const inCategory = visible.filter((report) => report.categoryId === category.id);
        return {
          categoryId: category.id,
          label: category.label,
          total: inCategory.length,
          open: inCategory.filter((report) => report.status !== "resolved").length,
          resolved: inCategory.filter((report) => report.status === "resolved").length,
        };
      })
      .filter((row) => row.total > 0),
    openTickets: sortForBoard(active),
    recentFixes: resolved
      .slice()
      .sort(
        (a, b) =>
          new Date(b.resolvedAt ?? b.updatedAt).getTime() -
          new Date(a.resolvedAt ?? a.updatedAt).getTime(),
      ),
    lastActivityAt: visible.reduce<string | null>(
      (latest, report) =>
        !latest || new Date(report.updatedAt).getTime() > new Date(latest).getTime()
          ? report.updatedAt
          : latest,
      null,
    ),
  };
}

export function buildZoneReports(reports: readonly Report[], theme: ZoneTheme): ZoneReport[] {
  return theme.zones.map((zone) => buildZoneReport(reports, theme, zone.id) as ZoneReport);
}
