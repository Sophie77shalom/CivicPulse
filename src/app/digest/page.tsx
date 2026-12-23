import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CircleCheck,
  Clock,
  Flame,
  MapPin,
  Repeat2,
  Share2,
  Timer,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Users,
} from "lucide-react";
import { UrgencyBadge } from "@/components/badges";
import { formatDuration, formatShortDate, minutesBetween } from "@/lib/domain/time";
import { buildWeeklyDigest } from "@/lib/insights/digest";
import { getActiveReportService } from "@/lib/reports/active";
import { theme, zoneLabel } from "@/lib/theme/client";
import { cx } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Weekly digest",
  description: "The last seven days of neighborhood reports, fixes and open priorities.",
};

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

export default async function DigestPage() {
  const now = new Date();
  const service = await getActiveReportService();
  const reports = await service.list();
  const digest = buildWeeklyDigest(reports, theme, now);

  const trend =
    digest.changePercent === null
      ? "First week with comparable data"
      : digest.changePercent === 0
        ? "Same volume as the previous week"
        : digest.changePercent > 0
          ? `${digest.changePercent}% more reports than the previous week`
          : `${Math.abs(digest.changePercent)}% fewer reports than the previous week`;
  const TrendIcon = (digest.changePercent ?? 0) >= 0 ? TrendingUp : TrendingDown;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-20 pt-7 sm:px-6 lg:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">Public digest</p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            This week in {theme.app.name}
          </h1>
          <p className="mt-2 max-w-xl text-[0.95rem] leading-relaxed text-muted">
            {formatShortDate(digest.start, theme.app.locale)} –{" "}
            {formatShortDate(digest.end, theme.app.locale)} · the reports neighbors filed, the fixes
            crews closed, and what still needs attention.
          </p>
        </div>
        <Link href="/impact" className="btn btn-secondary text-sm">
          <CircleCheck aria-hidden="true" className="h-4 w-4" />
          Full impact log
        </Link>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          icon={<CalendarDays aria-hidden="true" className="h-3.5 w-3.5 text-brand" />}
          label="New reports"
          value={String(digest.submitted)}
          detail={`${digest.neighbors} neighbors reporting`}
        />
        <Metric
          icon={<CircleCheck aria-hidden="true" className="h-3.5 w-3.5 text-ok" />}
          label="Fixed this week"
          value={String(digest.resolved)}
          detail={`${digest.resolutionRate}% of new reports closed`}
        />
        <Metric
          icon={<Clock aria-hidden="true" className="h-3.5 w-3.5 text-info" />}
          label="Avg. time to fix"
          value={
            digest.avgResolutionMinutes === null
              ? "—"
              : formatDuration(digest.avgResolutionMinutes)
          }
          detail="From report to resolution note"
        />
        <Metric
          icon={<TriangleAlert aria-hidden="true" className="h-3.5 w-3.5 text-danger" />}
          label="Critical still open"
          value={String(digest.criticalOpen)}
          detail="Needs a crew or an escalation"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span
          className={cx(
            "count-chip",
            (digest.changePercent ?? 0) >= 0 ? "text-brand" : "text-muted",
          )}
        >
          <TrendIcon aria-hidden="true" className="h-3.5 w-3.5" />
          {trend}
        </span>
        {digest.topCategory && (
          <span className="count-chip">
            <Flame aria-hidden="true" className="h-3.5 w-3.5 text-urgent-high" />
            Top category: {digest.topCategory.label} ({digest.topCategory.count})
          </span>
        )}
        {digest.topZone && (
          <span className="count-chip">
            <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-brand" />
            Busiest zone: {digest.topZone.label} ({digest.topZone.count})
          </span>
        )}
        <span className="count-chip">
          <Timer aria-hidden="true" className="h-3.5 w-3.5 text-info" />
          {digest.responseSla.rate === null ? (
            "No response data yet"
          ) : (
            <>
              Response target met {digest.responseSla.rate}%
              <span className="text-muted">
                ({digest.responseSla.met}/{digest.responseSla.total})
              </span>
            </>
          )}
        </span>
        <span
          className={cx(
            "count-chip",
            digest.recurring > 0 ? "border-warn/40 text-warn" : undefined,
          )}
        >
          <Repeat2 aria-hidden="true" className="h-3.5 w-3.5" />
          {digest.recurring === 0
            ? "No repeat issues"
            : `${digest.recurring} repeat ${digest.recurring === 1 ? "issue" : "issues"}`}
        </span>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.25fr_1fr] lg:items-start">
        <section aria-labelledby="digest-fixes" className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="digest-fixes" className="font-display text-xl font-semibold">
              Fixes closed this week
            </h2>
            <span className="text-[11px] font-semibold text-muted">
              {digest.resolved} {digest.resolved === 1 ? "ticket" : "tickets"}
            </span>
          </div>
          {digest.resolvedTickets.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
              No resolutions recorded in this window yet. Open tickets below are the next chance to
              close the loop.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {digest.resolvedTickets.slice(0, 5).map((report) => (
                <li
                  key={report.id}
                  className="rounded-xl border border-line bg-paper/60 p-3"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <UrgencyBadge urgency={report.urgency} />
                    <span className="text-[11px] font-semibold text-muted">{report.ref}</span>
                    {report.resolvedAt && (
                      <span className="ml-auto text-[11px] text-muted">
                        {formatShortDate(report.resolvedAt, theme.app.locale)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm font-semibold leading-snug">{report.title}</p>
                  {report.resolutionNote && (
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted">
                      {report.resolutionNote}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-semibold">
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
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="digest-attention" className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="digest-attention" className="font-display text-xl font-semibold">
              Still open
            </h2>
            <Link
              href="/board"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
            >
              Triage board
              <ArrowRight aria-hidden="true" className="h-3 w-3" />
            </Link>
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
            Oldest unresolved tickets across all zones.
          </p>
          {digest.attention.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
              Every ticket is resolved. That is a good week.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {digest.attention.map((report) => (
                <li key={report.id}>
                  <Link
                    href={`/track?ref=${report.ref}`}
                    className="block rounded-xl border border-line bg-paper/60 p-3 transition-colors hover:border-brand/40"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <UrgencyBadge urgency={report.urgency} />
                      <span className="text-[11px] font-semibold text-muted">{report.ref}</span>
                      <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-muted">
                        <Clock aria-hidden="true" className="h-3 w-3" />
                        {formatDuration(minutesBetween(report.createdAt, now.toISOString()))} old
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold leading-snug">{report.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <MapPin aria-hidden="true" className="h-3 w-3" />
                        {zoneLabel(report.zoneId)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users aria-hidden="true" className="h-3 w-3" />
                        {report.reportCount} reporting
                      </span>
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-muted">
        <Link
          href="/board"
          className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
        >
          Open the triage board
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
        <span aria-hidden="true">·</span>
        <Link
          href="/api/export"
          className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
        >
          Export the raw data
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
        <span aria-hidden="true">·</span>
        <span>Digest computed live from the shared ticket store.</span>
      </div>
    </div>
  );
}
