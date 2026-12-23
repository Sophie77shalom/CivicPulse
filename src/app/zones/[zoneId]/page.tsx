import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  Clock,
  MapPin,
  Share2,
  Timer,
  TriangleAlert,
  Users,
} from "lucide-react";
import { UrgencyBadge } from "@/components/badges";
import { SlaChip } from "@/components/sla-chip";
import { formatDuration, formatShortDate, relativeTime } from "@/lib/domain/time";
import { buildZoneReport } from "@/lib/insights/zone-report";
import { getActiveReportService } from "@/lib/reports/active";
import { theme } from "@/lib/theme/client";

type PageProps = { params: Promise<{ zoneId: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { zoneId } = await params;
  const zone = theme.zones.find((item) => item.id === zoneId);
  return {
    title: zone ? `${zone.label} report card` : "Zone not found",
    description: zone
      ? `Open tickets, response record, and fixes for ${zone.label} in ${theme.app.name}.`
      : "Unknown neighborhood zone.",
  };
}

function Metric({
  icon,
  label,
  value,
  detail,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="card p-4">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">
        {icon}
        {label}
      </p>
      <p className="tnum mt-1 font-display text-3xl font-semibold leading-none">{value}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">{detail}</p>
    </div>
  );
}

export default async function ZonePage({ params }: PageProps) {
  const { zoneId } = await params;
  const service = await getActiveReportService();
  const reports = await service.list();
  const zone = buildZoneReport(reports, theme, zoneId);
  if (!zone) notFound();

  const now = new Date();
  const active = zone.open + zone.inProgress;
  const fixes = zone.recentFixes.slice(0, 5);
  const oldestOpen = zone.openTickets[0] ?? null;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-20 pt-7 sm:px-6 lg:pt-10">
      <nav aria-label="Breadcrumb" className="text-xs text-muted">
        <Link href="/zones" className="font-semibold text-brand hover:underline">
          All zone cards
        </Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page">{zone.label}</span>
      </nav>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">
            Zone report card
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            {zone.label}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.95rem] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <MapPin aria-hidden="true" className="h-4 w-4 text-brand" />
              {zone.hint}
            </span>
            {zone.lastActivityAt && (
              <span className="inline-flex items-center gap-1.5 text-xs">
                <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                Last activity {relativeTime(zone.lastActivityAt, now)}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/impact" className="btn btn-secondary text-sm">
            <CircleCheck aria-hidden="true" className="h-4 w-4" />
            Impact log
          </Link>
          <Link href="/" className="btn btn-primary text-sm">
            Report an issue
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Metric
          icon={<MapPin aria-hidden="true" className="h-3.5 w-3.5 text-brand" />}
          label="Active"
          value={String(active)}
          detail={`${zone.open} open · ${zone.inProgress} in progress`}
        />
        <Metric
          icon={<TriangleAlert aria-hidden="true" className="h-3.5 w-3.5 text-urgent-critical" />}
          label="Critical open"
          value={String(zone.criticalOpen)}
          detail="Needs a crew or an escalation"
        />
        <Metric
          icon={<CircleCheck aria-hidden="true" className="h-3.5 w-3.5 text-ok" />}
          label="Resolved"
          value={String(zone.resolved)}
          detail={`${zone.resolutionRate}% of ${zone.total} tickets closed`}
        />
        <Metric
          icon={<Users aria-hidden="true" className="h-3.5 w-3.5 text-accent" />}
          label="Neighbors reporting"
          value={String(zone.neighbors)}
          detail="Reports counted, duplicates merged"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="count-chip">
          <Timer aria-hidden="true" className="h-3.5 w-3.5 text-info" />
          Avg first response {formatDuration(zone.avgFirstResponseMinutes)}
        </span>
        <span className="count-chip">
          <Timer aria-hidden="true" className="h-3.5 w-3.5 text-ok" />
          Avg time to fix {formatDuration(zone.avgResolutionMinutes)}
        </span>
        <span className="count-chip">
          {zone.responseSla.rate === null ? (
            "No responses yet"
          ) : (
            <>
              Response target met {zone.responseSla.rate}%
              <span className="text-muted">
                ({zone.responseSla.met}/{zone.responseSla.total})
              </span>
            </>
          )}
        </span>
        {oldestOpen && (
          <span className="text-muted">
            Oldest open: {oldestOpen.ref}, {relativeTime(oldestOpen.createdAt, now)}
          </span>
        )}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.35fr_1fr] lg:items-start">
        <section aria-labelledby="zone-open" className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="zone-open" className="font-display text-xl font-semibold">
              Open queue
            </h2>
            <span className="text-[11px] font-semibold text-muted">
              {active} {active === 1 ? "ticket" : "tickets"}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
            Open tickets first, then ranked by urgency × neighbors.
          </p>

          {zone.openTickets.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
              No open tickets in this zone. Residents can still report something new.
            </p>
          ) : (
            <ol className="mt-3 space-y-2">
              {zone.openTickets.map((report) => (
                <li key={report.id} className="rounded-xl border border-line bg-paper/60 p-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <UrgencyBadge urgency={report.urgency} />
                    <span className="text-[11px] font-semibold text-muted">{report.ref}</span>
                    <SlaChip report={report} now={now} className="ml-auto" />
                  </div>
                  <Link
                    href={`/track?ref=${report.ref}`}
                    className="mt-1.5 block text-sm font-semibold leading-snug transition-colors hover:text-brand hover:underline"
                  >
                    {report.title}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock aria-hidden="true" className="h-3 w-3" />
                      {relativeTime(report.createdAt, now)} old
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users aria-hidden="true" className="h-3 w-3" />
                      {report.reportCount} {report.reportCount === 1 ? "neighbor" : "neighbors"}
                    </span>
                    {report.landmark && <span className="truncate">{report.landmark}</span>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <div className="space-y-4">
          <section aria-labelledby="zone-fixes" className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="zone-fixes" className="font-display text-xl font-semibold">
                Fixes here
              </h2>
              <span className="text-[11px] font-semibold text-muted">
                {zone.resolved} {zone.resolved === 1 ? "ticket" : "tickets"}
              </span>
            </div>
            {fixes.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
                No fixes recorded in this zone yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {fixes.map((report) => (
                  <li key={report.id} className="rounded-xl border border-line bg-paper/60 p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CircleCheck aria-hidden="true" className="h-3.5 w-3.5 text-ok" />
                      <span className="text-[11px] font-semibold text-muted">{report.ref}</span>
                      {report.resolvedAt && (
                        <span className="ml-auto text-[11px] text-muted">
                          {formatShortDate(report.resolvedAt, theme.app.locale)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold leading-snug">{report.title}</p>
                    {report.resolutionNote && (
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted">
                        {report.resolutionNote}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                      <Link
                        href={`/track?ref=${report.ref}`}
                        className="inline-flex items-center gap-1 text-brand hover:underline"
                      >
                        Track
                        <ArrowRight aria-hidden="true" className="h-3 w-3" />
                      </Link>
                      <a
                        href={`/api/reports/${report.id}/card`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-muted hover:text-ink"
                      >
                        <Share2 aria-hidden="true" className="h-3 w-3" />
                        Proof card
                      </a>
                      {report.afterPhotoDataUrl && (
                        <span className="text-ok">After photo on file</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="zone-mix" className="card p-4 sm:p-5">
            <h2 id="zone-mix" className="font-display text-xl font-semibold">
              What residents report
            </h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              Resolved share of each category in this zone.
            </p>
            {zone.byCategory.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No reports in this zone yet.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {zone.byCategory.map((row) => {
                  const percent = Math.round((row.resolved / row.total) * 100);
                  return (
                    <li key={row.categoryId}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold">{row.label}</span>
                        <span className="tnum flex-none text-muted">
                          {row.resolved}/{row.total} fixed · {row.open} open
                        </span>
                      </div>
                      <div
                        className="mt-1 h-1.5 overflow-hidden rounded-full bg-line/70"
                        role="img"
                        aria-label={`${row.label}: ${row.resolved} of ${row.total} resolved`}
                      >
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="rounded-2xl border border-dashed border-line p-4 text-xs leading-relaxed text-muted">
            <h2 className="font-display text-base font-semibold text-ink">How to read this card</h2>
            <p className="mt-1">
              A neighbor report becomes one ticket; duplicates raise the neighbor count. A ticket is
              resolved only with a coordinator note, and the response clock stops when a coordinator
              claims it.
            </p>
            <Link
              href="/board"
              className="mt-2 inline-flex items-center gap-1 font-semibold text-brand hover:underline"
            >
              Open the coordinator board
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
