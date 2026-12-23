import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CircleCheck,
  Clock,
  Gauge,
  MapPin,
  Share2,
  Timer,
  TriangleAlert,
  Users,
} from "lucide-react";
import { CategoryChip, ChannelBadge, UrgencyBadge } from "@/components/badges";
import { CategoryIcon } from "@/components/category-icon";
import { ListenButton } from "@/components/listen-button";
import { formatDuration, formatShortDate, minutesBetween } from "@/lib/domain/time";
import type { ImpactStats, ReportView } from "@/lib/domain/types";
import { buildZoneReports } from "@/lib/insights/zone-report";
import { getActiveReportService } from "@/lib/reports/active";
import { findCategory, theme, zoneLabel } from "@/lib/theme/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Community impact log",
  description: theme.app.impactSubtitle,
};

function MetricCard({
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
    <div className="card flex flex-col gap-1 p-4">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">
        {icon}
        {label}
      </p>
      <p className="tnum font-display text-3xl font-semibold leading-none">{value}</p>
      <p className="text-[11px] leading-relaxed text-muted">{detail}</p>
    </div>
  );
}

function CategoryCoverage({ stats }: { stats: ImpactStats }) {
  return (
    <div className="card p-5">
      <h2 className="font-display text-lg font-semibold">Coverage by category</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        Resolved share of every issue type reported this cycle.
      </p>
      <ul className="mt-4 space-y-3.5">
        {stats.byCategory.map((row) => {
          const category = findCategory(row.categoryId);
          const percent = row.total ? Math.round((row.resolved / row.total) * 100) : 0;
          return (
            <li key={row.categoryId}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                  <CategoryIcon
                    name={category?.icon ?? "tag"}
                    className="h-3.5 w-3.5 flex-none text-brand"
                  />
                  <span className="truncate">{row.label}</span>
                </span>
                <span className="tnum flex-none font-semibold text-muted">
                  {row.resolved} of {row.total} resolved
                </span>
              </div>
              <div
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-line/70"
                role="img"
                aria-label={`${row.label}: ${row.resolved} of ${row.total} resolved`}
              >
                <div
                  className="h-full rounded-full bg-brand"
                  style={{ width: row.total ? `${Math.max(percent, 4)}%` : "0%" }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ResolvedEntry({ report }: { report: ReportView }) {
  const category = findCategory(report.categoryId);
  const listenText = [
    `${report.title}.`,
    `Reported ${report.reportCount === 1 ? "by 1 neighbor" : `by ${report.reportCount} neighbors`}.`,
    `Reported: ${report.rawText}`,
    report.resolutionNote ? `Resolution: ${report.resolutionNote}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <UrgencyBadge urgency={report.urgency} />
        <CategoryChip
          icon={<CategoryIcon name={category?.icon ?? "tag"} className="h-3.5 w-3.5" />}
          label={category?.label ?? report.categoryId}
        />
        <ChannelBadge channel={report.channel} />
        <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-muted">
          <CircleCheck aria-hidden="true" className="h-3.5 w-3.5 text-ok" />
          Resolved
        </span>
      </div>

      <h3 className="mt-2.5 font-display text-xl font-semibold leading-snug">{report.title}</h3>

      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-paper/60 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted">Reported</p>
          <p className="mt-1 text-sm italic leading-relaxed">
            &ldquo;{report.rawText}&rdquo;
          </p>
        </div>
        {report.resolutionNote && (
          <div className="rounded-xl border border-ok/30 bg-ok-soft p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ok">Resolution</p>
            <p className="mt-1 text-sm leading-relaxed">{report.resolutionNote}</p>
          </div>
        )}
      </div>

      {(report.hasPhoto || report.hasAfterPhoto) && (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {report.hasPhoto && (
            <figure>
              <a
                href={`/api/reports/${report.id}/photo`}
                target="_blank"
                rel="noreferrer"
                className="block"
                aria-label="Open the before photo in a new tab"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/reports/${report.id}/photo`}
                  alt={`Before photo for: ${report.title}`}
                  loading="lazy"
                  className="h-32 w-full rounded-xl border border-line object-cover"
                />
              </a>
              <figcaption className="mt-1 text-[11px] font-semibold text-muted">Before</figcaption>
            </figure>
          )}
          {report.hasAfterPhoto && (
            <figure>
              <a
                href={`/api/reports/${report.id}/photo?variant=after`}
                target="_blank"
                rel="noreferrer"
                className="block"
                aria-label="Open the after photo in a new tab"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/reports/${report.id}/photo?variant=after`}
                  alt={`After photo proving the fix for: ${report.title}`}
                  loading="lazy"
                  className="h-32 w-full rounded-xl border border-ok/40 object-cover"
                />
              </a>
              <figcaption className="mt-1 text-[11px] font-semibold text-ok">
                After — proof of fix
              </figcaption>
            </figure>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1">
          <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
          {zoneLabel(report.zoneId)}
        </span>
        {report.resolvedAt && (
          <span className="inline-flex items-center gap-1">
            <Clock aria-hidden="true" className="h-3.5 w-3.5" />
            {formatShortDate(report.resolvedAt, theme.app.locale)}
          </span>
        )}
        {report.resolvedAt && (
          <span className="inline-flex items-center gap-1">
            <Timer aria-hidden="true" className="h-3.5 w-3.5" />
            {formatDuration(minutesBetween(report.createdAt, report.resolvedAt))} from report to fix
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <Users aria-hidden="true" className="h-3.5 w-3.5" />
          {report.reportCount === 1 ? "1 neighbor" : `${report.reportCount} neighbors`}
        </span>
        {report.assignee && (
          <span className="font-semibold text-info">Handled by {report.assignee}</span>
        )}
        <Link
          href={`/track?ref=${report.ref}`}
          className="font-semibold text-brand hover:underline"
        >
          {report.ref} · track
        </Link>
        <a
          href={`/api/reports/${report.id}/card`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-muted hover:text-ink"
          title="Open a shareable proof card for this resolution"
        >
          <Share2 aria-hidden="true" className="h-3.5 w-3.5" />
          Proof card
        </a>
        <div className="ml-auto">
          <ListenButton text={listenText} label="Read this resolution aloud" />
        </div>
      </div>
    </article>
  );
}

export default async function ImpactPage() {
  const service = await getActiveReportService();
  const { stats, resolved } = await service.impact();
  const zoneCards = buildZoneReports(await service.list(), theme);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-20 pt-7 sm:px-6 lg:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">
            Public proof of work
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            {theme.app.impactTitle}
          </h1>
          <p className="mt-2 max-w-xl text-[0.95rem] leading-relaxed text-muted">
            {theme.app.impactSubtitle}
          </p>
        </div>
        <Link href="/board" className="btn btn-secondary text-sm">
          Triage board
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>

      <section aria-label="Impact metrics" className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <MetricCard
          icon={<CircleCheck aria-hidden="true" className="h-3.5 w-3.5 text-ok" />}
          label="Resolved"
          value={String(stats.resolved)}
          detail={`${stats.resolutionRate}% of ${stats.totalReports} reported tickets closed`}
        />
        <MetricCard
          icon={<Users aria-hidden="true" className="h-3.5 w-3.5 text-brand" />}
          label="Neighbors reporting"
          value={String(stats.neighborsReporting)}
          detail="Total reports counted across visible tickets"
        />
        <MetricCard
          icon={<Timer aria-hidden="true" className="h-3.5 w-3.5 text-info" />}
          label="Avg first response"
          value={formatDuration(stats.avgFirstResponseMinutes)}
          detail="Time from report to a coordinator claiming it"
        />
        <MetricCard
          icon={<Gauge aria-hidden="true" className="h-3.5 w-3.5 text-accent" />}
          label="Avg time to fix"
          value={formatDuration(stats.avgResolutionMinutes)}
          detail="Time from report to resolved with a note"
        />
      </section>

      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="h-2 w-2 rounded-full bg-urgent-medium" aria-hidden="true" />
          {stats.open} open
        </span>
        <span className="text-faint" aria-hidden="true">
          ·
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="h-2 w-2 rounded-full bg-info" aria-hidden="true" />
          {stats.inProgress} in progress
        </span>
        <span className="text-faint" aria-hidden="true">
          ·
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <TriangleAlert aria-hidden="true" className="h-3.5 w-3.5 text-urgent-critical" />
          {stats.criticalOpen} critical still open
        </span>
        <Link
          href="/board"
          className="ml-auto inline-flex items-center gap-1 font-semibold text-brand hover:underline"
        >
          Help triage
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>

      <section aria-labelledby="impact-zones" className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="impact-zones" className="font-display text-2xl font-semibold">
              Zone report cards
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Open queue, response record, and fixes for every neighborhood.
            </p>
          </div>
          <Link
            href="/zones"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
          >
            All zones
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {zoneCards.map((zone) => {
            const active = zone.open + zone.inProgress;
            return (
              <Link
                key={zone.zoneId}
                href={`/zones/${zone.zoneId}`}
                className="rounded-xl border border-line bg-surface p-3 shadow-card transition-colors hover:border-brand/40"
              >
                <p className="truncate text-xs font-semibold">{zone.label}</p>
                <p className="tnum mt-1 font-display text-2xl font-semibold leading-none">
                  {active}
                </p>
                <p className="text-[10px] text-muted">
                  active · {zone.criticalOpen} critical
                </p>
                <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
                  <span>{zone.resolved} fixed</span>
                  <span className="font-semibold text-brand">{zone.resolutionRate}%</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <section aria-labelledby="resolved-heading">
          <h2 id="resolved-heading" className="font-display text-2xl font-semibold">
            Resolved tickets
          </h2>
          <p className="mt-1 text-xs text-muted">
            Every entry carries the coordinator&apos;s note so residents can verify the fix.
          </p>

          {resolved.length === 0 ? (
            <div className="card mt-4 p-6 text-center">
              <CircleCheck aria-hidden="true" className="mx-auto h-8 w-8 text-brand" />
              <p className="mt-2 font-display text-lg font-semibold">No fixes logged yet</p>
              <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-muted">
                Resolve a ticket on the triage board and it will appear here with its resolution
                note.
              </p>
              <Link href="/board" className="btn btn-primary mx-auto mt-4 text-sm">
                Open the triage board
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {resolved.map((report) => (
                <ResolvedEntry key={report.id} report={report} />
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <CategoryCoverage stats={stats} />

          <div className="rounded-2xl border border-dashed border-line p-4">
            <h2 className="font-display text-base font-semibold">How numbers are counted</h2>
            <ul className="mt-2 space-y-2 text-xs leading-relaxed text-muted">
              <li>Duplicate reports merge into one ticket and raise its neighbor count.</li>
              <li>First response is the moment a coordinator claims a ticket.</li>
              <li>Resolved tickets only count once a resolution note is saved.</li>
              <li>Each urgency level has a first-response target; the board flags tickets past it.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
