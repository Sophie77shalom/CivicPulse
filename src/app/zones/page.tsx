import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CircleCheck,
  MapPin,
  Timer,
  TriangleAlert,
  Users,
} from "lucide-react";
import { relativeTime } from "@/lib/domain/time";
import { buildZoneReports } from "@/lib/insights/zone-report";
import { getActiveReportService } from "@/lib/reports/active";
import { theme } from "@/lib/theme/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Zone report cards",
  description: "Public accountability for every neighborhood: open queues, response records, and fixes.",
};

export default async function ZonesPage() {
  const service = await getActiveReportService();
  const reports = await service.list();
  const zones = buildZoneReports(reports, theme);
  const now = new Date();
  const totalActive = zones.reduce((sum, zone) => sum + zone.open + zone.inProgress, 0);
  const totalCritical = zones.reduce((sum, zone) => sum + zone.criticalOpen, 0);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-20 pt-7 sm:px-6 lg:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">
            Public accountability
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            Zone report cards
          </h1>
          <p className="mt-2 max-w-xl text-[0.95rem] leading-relaxed text-muted">
            Every neighborhood, its open queue, its response record, and the fixes residents can
            verify. Live from the same ticket store as the triage board.
          </p>
        </div>
        <Link href="/impact" className="btn btn-secondary text-sm">
          <CircleCheck aria-hidden="true" className="h-4 w-4" />
          Community impact log
        </Link>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="count-chip">
          <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-brand" />
          {zones.length} zones
        </span>
        <span className="count-chip">
          {totalActive} active {totalActive === 1 ? "ticket" : "tickets"}
        </span>
        <span className="count-chip">
          <TriangleAlert aria-hidden="true" className="h-3.5 w-3.5 text-urgent-critical" />
          {totalCritical} critical open
        </span>
        <span className="text-muted">Updated with every report, claim, and resolution.</span>
      </div>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {zones.map((zone) => {
          const active = zone.open + zone.inProgress;
          return (
            <li key={zone.zoneId}>
              <Link
                href={`/zones/${zone.zoneId}`}
                className="card group flex h-full flex-col p-4 transition-colors hover:border-brand/40"
              >
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 grid h-8 w-8 flex-none place-items-center rounded-lg bg-brand-soft text-brand">
                    <MapPin aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-semibold leading-snug">
                      {zone.label}
                    </h2>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-muted">{zone.hint}</p>
                  </div>
                  <ArrowRight
                    aria-hidden="true"
                    className="ml-auto h-4 w-4 flex-none text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                  />
                </div>

                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-paper/70 px-1 py-1.5">
                    <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                      Active
                    </dt>
                    <dd className="tnum font-display text-xl font-semibold leading-none">
                      {active}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-paper/70 px-1 py-1.5">
                    <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                      Critical
                    </dt>
                    <dd className="tnum font-display text-xl font-semibold leading-none">
                      {zone.criticalOpen}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-paper/70 px-1 py-1.5">
                    <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                      Fixed
                    </dt>
                    <dd className="tnum font-display text-xl font-semibold leading-none">
                      {zone.resolved}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-muted">
                    <span>Resolution rate</span>
                    <span className="tnum">{zone.resolutionRate}%</span>
                  </div>
                  <div
                    className="mt-1 h-1.5 overflow-hidden rounded-full bg-line/70"
                    role="img"
                    aria-label={`${zone.label}: ${zone.resolutionRate} percent of tickets resolved`}
                  >
                    <div
                      className="h-full rounded-full bg-ok"
                      style={{ width: `${Math.min(zone.resolutionRate, 100)}%` }}
                    />
                  </div>
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 text-[10px] text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Users aria-hidden="true" className="h-3 w-3" />
                    {zone.neighbors} reporting
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Timer aria-hidden="true" className="h-3 w-3" />
                    {zone.responseSla.rate === null ? "No replies yet" : `${zone.responseSla.rate}% inside target`}
                  </span>
                  {zone.lastActivityAt && (
                    <span className="ml-auto">{relativeTime(zone.lastActivityAt, now)}</span>
                  )}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-muted">
        <span>Response targets:</span>
        {(["critical", "high", "medium", "low"] as const).map((urgency) => (
          <span key={urgency} className="count-chip">
            {theme.urgency[urgency].label} · {theme.urgency[urgency].responseTarget}
          </span>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
        <Link
          href="/"
          className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
        >
          Report an issue
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
        <span aria-hidden="true">·</span>
        <Link
          href="/digest"
          className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
        >
          This week&apos;s digest
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
        <span aria-hidden="true">·</span>
        <Link
          href="/board"
          className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
        >
          Open the triage board
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
