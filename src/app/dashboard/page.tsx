import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlarmClock,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FlaskConical,
  History,
  Inbox,
  LineChart,
  MapPin,
  Megaphone,
  MessageSquarePlus,
  Radio,
  Repeat2,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  UserRoundPlus,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SessionStatus } from "@/components/auth/session-status";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ModeSwitch } from "@/components/mode-switch";
import { UrgencyBadge } from "@/components/badges";
import { SlaChip } from "@/components/sla-chip";
import { requirePageSession } from "@/lib/auth/server";
import { isOverdue } from "@/lib/domain/sla";
import { formatDuration, formatShortDate, relativeTime } from "@/lib/domain/time";
import { modeMeta } from "@/lib/mode";
import { getActiveMode } from "@/lib/mode/server";
import { buildTeamWorkload } from "@/lib/insights/team";
import { buildFollowUps } from "@/lib/insights/follow-ups";
import { findRecurrences } from "@/lib/insights/recurrence";
import { buildShiftBriefing, buildDailyVolume, type BriefingKind } from "@/lib/insights/trend";
import { getActiveReportService } from "@/lib/reports/active";
import { theme, zoneLabel } from "@/lib/theme/client";
import { cx } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Operations dashboard",
  description: "Coordinator overview of open tickets, overdue work, zone load, and recent fixes.",
};

function Stat({
  icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
  tone?: string;
}) {
  return (
    <div className="card p-4">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">
        {icon}
        {label}
      </p>
      <p
        className={cx(
          "tnum mt-1 font-display text-3xl font-semibold leading-none",
          tone,
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">{detail}</p>
    </div>
  );
}

const ACTIONS: Array<{
  href: string;
  label: string;
  detail: string;
  icon: LucideIcon;
  download?: boolean;
}> = [
  {
    href: "/board",
    label: "Triage board",
    detail: "Claim, resolve, dispatch",
    icon: ClipboardList,
  },
  { href: "/digest", label: "Weekly digest", detail: "This week's numbers", icon: CalendarDays },
  { href: "/impact", label: "Impact log", detail: "Published fixes", icon: LineChart },
  { href: "/track", label: "Public tracker", detail: "Neighbor view", icon: Megaphone },
  { href: "/text", label: "SMS simulator", detail: "Low-data intake", icon: Inbox },
  { href: "/activity", label: "Activity log", detail: "Who changed what", icon: History },
  {
    href: "/api/export",
    label: "Export CSV",
    detail: "Spreadsheet backup",
    icon: Download,
    download: true,
  },
  { href: "/", label: "Report an issue", detail: "Public intake form", icon: MessageSquarePlus },
];

const BRIEFING_META: Record<
  BriefingKind,
  { label: string; icon: LucideIcon; tone: string }
> = {
  close: {
    label: "Close loop",
    icon: CheckCircle2,
    tone: "border-ok/40 bg-ok-soft text-ok",
  },
  escalate: {
    label: "Escalate",
    icon: TriangleAlert,
    tone: "border-danger/40 bg-danger-soft text-danger",
  },
  assign: {
    label: "Assign",
    icon: UserRoundPlus,
    tone: "border-info/40 bg-info-soft text-info",
  },
  respond: {
    label: "Respond",
    icon: Clock,
    tone: "border-warn/40 bg-warn-soft text-warn",
  },
};

const FOLLOW_UP_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatFollowUpDay(value: string): string {
  return FOLLOW_UP_DAY.format(new Date(`${value}T00:00:00.000Z`));
}

export default async function DashboardPage() {
  const session = await requirePageSession("/dashboard");
  const mode = await getActiveMode();
  const meta = modeMeta(mode);
  const now = new Date();
  const service = await getActiveReportService();
  const [reports, impact] = await Promise.all([service.list(), service.impact()]);

  const open = reports.filter((report) => report.status === "open");
  const inProgress = reports.filter((report) => report.status === "in_progress");
  const active = reports.filter((report) => report.status !== "resolved");
  const overdue = reports.filter((report) =>
    isOverdue(report, theme.urgency[report.urgency].responseMinutes, now),
  );
  const criticalOpen = active.filter((report) => report.urgency === "critical");
  const priority = active.slice(0, 6);
  const briefing = buildShiftBriefing(reports, theme, now);
  const volume = buildDailyVolume(reports, now, 7);
  const weeklySubmitted = volume.reduce((sum, day) => sum + day.submitted, 0);
  const weeklyResolved = volume.reduce((sum, day) => sum + day.resolved, 0);
  const peakVolume = Math.max(
    1,
    ...volume.map((day) => Math.max(day.submitted, day.resolved)),
  );

  const zoneRows = theme.zones
    .map((zone) => {
      const inZone = active.filter((report) => report.zoneId === zone.id);
      return {
        zone,
        count: inZone.length,
        critical: inZone.filter((report) => report.urgency === "critical").length,
      };
    })
    .sort((a, b) => b.count - a.count);
  const busiest = Math.max(1, ...zoneRows.map((row) => row.count));

  const teamLoad = buildTeamWorkload(reports, theme);
  const busiestMember = Math.max(1, ...teamLoad.members.map((member) => member.active));

  const followUps = buildFollowUps(reports, now);

  const recurrences = findRecurrences(reports);
  const recurring = reports
    .flatMap((report) => {
      const info = recurrences.get(report.id);
      return info ? [{ report, info }] : [];
    })
    .sort(
      (a, b) =>
        b.info.count - a.info.count || a.info.daysSinceLastFix - b.info.daysSinceLastFix,
    );
  const multiFix = recurring.filter((row) => row.info.count > 1).length;

  const firstName = session.name.split(/\s+/)[0] || session.name;
  const avgFirstResponse = impact.stats.avgFirstResponseMinutes;
  const avgResolution = impact.stats.avgResolutionMinutes;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-7 sm:px-6 lg:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
            Coordinator dashboard
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Signed in as <span className="font-semibold text-ink">{session.name}</span> ·{" "}
            {active.length} active {active.length === 1 ? "ticket" : "tickets"} across{" "}
            {theme.zones.length} zones.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <span className="count-chip border-ok/40 text-ok">
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
              Session protected
            </span>
            <span className="count-chip">
              <Users aria-hidden="true" className="h-3.5 w-3.5" />
              {impact.stats.neighborsReporting} neighbors reporting
            </span>
            <span className="count-chip">
              <Clock aria-hidden="true" className="h-3.5 w-3.5" />
              Avg first response{" "}
              {avgFirstResponse === null ? "—" : formatDuration(avgFirstResponse)}
            </span>
            <SessionStatus expiresAt={new Date(session.expiresAt).toISOString()} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/board" className="btn btn-primary text-sm">
            <ClipboardList aria-hidden="true" className="h-4 w-4" />
            Open triage board
          </Link>
          <SignOutButton />
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={<Inbox aria-hidden="true" className="h-3.5 w-3.5 text-brand" />}
          label="Active tickets"
          value={String(active.length)}
          detail={`${open.length} open · ${inProgress.length} in progress`}
        />
        <Stat
          icon={<AlarmClock aria-hidden="true" className="h-3.5 w-3.5 text-danger" />}
          label="Overdue now"
          value={String(overdue.length)}
          detail="Past the first-response target"
          tone={overdue.length > 0 ? "text-danger" : undefined}
        />
        <Stat
          icon={<TriangleAlert aria-hidden="true" className="h-3.5 w-3.5 text-urgent-critical" />}
          label="Critical open"
          value={String(criticalOpen.length)}
          detail="Escalate or dispatch a crew"
        />
        <Stat
          icon={<CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-ok" />}
          label="Resolution rate"
          value={`${impact.stats.resolutionRate}%`}
          detail={`${impact.stats.resolved} of ${impact.stats.totalReports} tickets closed`}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_1fr] lg:items-stretch">
        <section aria-labelledby="dashboard-briefing" className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="dashboard-briefing"
              className="flex items-center gap-1.5 font-display text-xl font-semibold"
            >
              <Sparkles aria-hidden="true" className="h-4 w-4 text-brand" />
              Shift briefing
            </h2>
            <span className="count-chip">Next {briefing.actions.length} moves</span>
          </div>
          <p className="mt-1 text-sm font-medium">{briefing.headline}</p>

          {briefing.actions.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
              Nothing critical is slipping right now. Use the queue below to keep closing the loop.
            </p>
          ) : (
            <ol className="mt-3 space-y-2">
              {briefing.actions.map((action, index) => {
                const meta = BRIEFING_META[action.kind];
                const Icon = meta.icon;
                return (
                  <li key={action.reportId}>
                    <Link
                      href={`/track?ref=${action.ref}`}
                      className="group flex items-start gap-3 rounded-xl border border-line bg-paper/60 p-3 transition-colors hover:border-brand/40"
                    >
                      <span
                        aria-hidden="true"
                        className={cx(
                          "mt-0.5 grid h-8 w-8 flex-none place-items-center rounded-lg border",
                          meta.tone,
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cx(
                              "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                              meta.tone,
                            )}
                          >
                            {meta.label}
                          </span>
                          <span className="text-[11px] font-semibold text-muted">
                            {action.ref}
                          </span>
                          <span className="text-[11px] text-muted">· step {index + 1}</span>
                        </span>
                        <span className="mt-1 block text-sm font-semibold leading-snug">
                          {action.title}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
                          {action.reason}
                        </span>
                      </span>
                      <ArrowRight
                        aria-hidden="true"
                        className="mt-2 h-4 w-4 flex-none text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                      />
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}

          <p className="mt-3 text-[11px] text-muted">
            <Link href="/board" className="font-semibold text-brand hover:underline">
              Open the queue
            </Link>{" "}
            · recalculated from live tickets on every load.
          </p>
        </section>

        <section aria-labelledby="dashboard-week" className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="dashboard-week" className="font-display text-xl font-semibold">
              Last 7 days
            </h2>
            <span className="text-[11px] font-semibold text-muted">
              {weeklySubmitted} in · {weeklyResolved} fixed
            </span>
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
            Submissions and closures per day across every channel.
          </p>

          <div
            role="img"
            aria-label={`Last seven days: ${weeklySubmitted} reports submitted and ${weeklyResolved} resolved`}
            className="mt-4 flex h-32 items-stretch gap-1.5"
          >
            {volume.map((day) => {
              const label = new Date(`${day.date}T00:00:00.000Z`).toLocaleDateString(
                theme.app.locale,
                { weekday: "narrow" },
              );
              const submittedHeight = day.submitted
                ? Math.max(4, Math.round((day.submitted / peakVolume) * 100))
                : 0;
              const resolvedHeight = day.resolved
                ? Math.max(4, Math.round((day.resolved / peakVolume) * 100))
                : 0;
              return (
                <div
                  key={day.date}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1"
                >
                  <div
                    aria-hidden="true"
                    className="flex min-h-0 w-full flex-1 items-end justify-center gap-1"
                  >
                    <div
                      className="w-1/2 rounded-t bg-brand/70"
                      title={`${day.submitted} submitted`}
                      style={{ height: `${submittedHeight}%` }}
                    />
                    <div
                      className="w-1/2 rounded-t bg-ok/70"
                      title={`${day.resolved} resolved`}
                      style={{ height: `${resolvedHeight}%` }}
                    />
                  </div>
                  <span className="text-[9px] uppercase text-muted">{label}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap gap-3 text-[10px] text-muted">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-sm bg-brand/70" aria-hidden="true" />
              Submitted
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-sm bg-ok/70" aria-hidden="true" />
              Resolved
            </span>
            <span className="ml-auto">UTC days</span>
          </div>
          <p className="mt-4 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
            {weeklySubmitted > 0
              ? `${weeklySubmitted} reports arrived this week and ${weeklyResolved} closures were recorded.`
              : "No reports arrived in this window yet."}
          </p>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_1fr] lg:items-start">
        <section aria-labelledby="dashboard-queue" className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="dashboard-queue" className="font-display text-xl font-semibold">
                Priority queue
              </h2>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                Urgency × neighbors reporting. SLA chips flag work about to slip.
              </p>
            </div>
            <Link
              href="/board"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
            >
              Work the full board
              <ArrowRight aria-hidden="true" className="h-3 w-3" />
            </Link>
          </div>

          {priority.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
              Every ticket is resolved. The queue is clear.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {priority.map((report) => (
                <li key={report.id}>
                  <Link
                    href={`/track?ref=${report.ref}`}
                    className="block rounded-xl border border-line bg-paper/60 p-3 transition-colors hover:border-brand/40"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <UrgencyBadge urgency={report.urgency} />
                      <span className="text-[11px] font-semibold text-muted">{report.ref}</span>
                      <SlaChip report={report} now={now} className="ml-auto" />
                    </div>
                    <p className="mt-1.5 text-sm font-semibold leading-snug">{report.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <MapPin aria-hidden="true" className="h-3 w-3" />
                        {zoneLabel(report.zoneId)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users aria-hidden="true" className="h-3 w-3" />
                        {report.reportCount} reporting
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock aria-hidden="true" className="h-3 w-3" />
                        {relativeTime(report.createdAt, now)}
                      </span>
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-muted">
            <a
              href="/api/export"
              download
              className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
            >
              <Download aria-hidden="true" className="h-3 w-3" />
              Export the queue
            </a>
            <span aria-hidden="true">·</span>
            <Link href="/digest" className="font-semibold text-brand hover:underline">
              Read the weekly digest
            </Link>
          </div>
        </section>

        <section aria-labelledby="dashboard-zones" className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="dashboard-zones" className="font-display text-xl font-semibold">
              Zone load
            </h2>
            <span className="text-[11px] font-semibold text-muted">Unresolved tickets</span>
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
            Where the open workload is concentrated right now.
          </p>
          <ul className="mt-3 space-y-3">
            {zoneRows.map(({ zone, count, critical }) => (
              <li key={zone.id}>
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="flex min-w-0 items-center gap-1.5 font-medium">
                    <span
                      aria-hidden="true"
                      className={cx(
                        "h-2 w-2 flex-none rounded-full",
                        critical > 0 ? "bg-urgent-critical" : "bg-brand",
                      )}
                    />
                    <span className="truncate">{zone.label}</span>
                  </span>
                  <span className="tnum flex shrink-0 items-center gap-2 text-muted">
                    {critical > 0 && (
                      <span className="text-[10px] font-bold uppercase tracking-wide text-danger">
                        {critical} critical
                      </span>
                    )}
                    <span className="font-semibold text-ink">{count}</span>
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
                  <div
                    className={cx(
                      "h-full rounded-full",
                      critical > 0 ? "bg-urgent-critical/70" : "bg-brand/70",
                    )}
                    style={{ width: `${Math.round((count / busiest) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
            {overdue.length > 0
              ? `${overdue.length} open ${overdue.length === 1 ? "ticket is" : "tickets are"} past the first-response target.`
              : "No open ticket is past its first-response target."}
          </p>
        </section>
      </div>

      <section aria-labelledby="dashboard-team" className="card mt-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="dashboard-team" className="font-display text-xl font-semibold">
              Team load
            </h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              Assigned active tickets per roster member. Assign or reassign from any ticket card.
            </p>
          </div>
          <span className="count-chip">
            <Users aria-hidden="true" className="h-3.5 w-3.5" />
            {teamLoad.unassignedActive} unassigned
          </span>
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {teamLoad.members.map((member) => (
            <li key={member.name} className="rounded-xl border border-line bg-paper/60 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{member.name}</p>
                  <p className="truncate text-[10px] uppercase tracking-wide text-muted">
                    {member.role}
                  </p>
                </div>
                <span
                  className={cx(
                    "tnum font-display text-2xl font-semibold leading-none",
                    member.active === 0 && "text-faint",
                  )}
                >
                  {member.active}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper">
                <div
                  className="h-full rounded-full bg-brand/70"
                  style={{ width: `${Math.round((member.active / busiestMember) * 100)}%` }}
                />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted">
                <span>{member.active} active</span>
                {member.critical > 0 && (
                  <span className="font-bold text-danger">{member.critical} critical</span>
                )}
                <span className="ml-auto">{member.resolved} fixed</span>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
          {teamLoad.unassignedActive > 0
            ? `${teamLoad.unassignedActive} active ${
                teamLoad.unassignedActive === 1 ? "ticket still needs" : "tickets still need"
              } an owner.`
            : "Every active ticket has an owner."}
          {teamLoad.busiest && (
            <>
              {" "}
              Busiest: <span className="font-semibold text-ink">{teamLoad.busiest.name}</span> with{" "}
              {teamLoad.busiest.active} active.
            </>
          )}
          {teamLoad.unlistedActive > 0 && (
            <>
              {" "}
              {teamLoad.unlistedActive} assigned to{" "}
              {teamLoad.unlistedActive === 1 ? "a name" : "names"} outside the roster.
            </>
          )}{" "}
          <Link href="/board" className="font-semibold text-brand hover:underline">
            Open the board
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="dashboard-followups" className="card mt-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="dashboard-followups" className="font-display text-xl font-semibold">
              Follow-ups
            </h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              Promised dates residents can see on the public tracker.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {followUps.overdue > 0 && (
              <span className="count-chip border-danger/40 text-danger">
                <CalendarClock aria-hidden="true" className="h-3.5 w-3.5" />
                {followUps.overdue} overdue
              </span>
            )}
            <span className="count-chip">{followUps.today} due today</span>
            <span className="count-chip">{followUps.upcoming} upcoming</span>
          </div>
        </div>
        {followUps.rows.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
            No follow-up dates promised. Set one from any active ticket card.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {followUps.rows.slice(0, 4).map((row) => (
              <li key={row.id}>
                <Link
                  href={`/track?ref=${encodeURIComponent(row.ref)}`}
                  className="flex items-start gap-3 rounded-xl border border-line bg-paper/60 p-3 transition hover:border-brand/40 hover:bg-paper"
                >
                  <span
                    className={cx(
                      "mt-0.5 flex w-12 shrink-0 flex-col items-center rounded-lg border px-1 py-1.5 text-center",
                      row.state === "overdue" && "border-danger/40 bg-danger-soft text-danger",
                      row.state === "today" && "border-warn/40 bg-warn-soft text-warn",
                      row.state === "upcoming" && "border-line bg-card text-muted",
                    )}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wide">
                      {row.state === "overdue" ? "Late" : row.state === "today" ? "Today" : "Due"}
                    </span>
                    <span className="tnum mt-0.5 text-[11px] font-semibold">
                      {formatFollowUpDay(row.followUpOn)}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold tracking-wide text-muted">
                        {row.ref}
                      </span>
                      <UrgencyBadge urgency={row.urgency} />
                    </span>
                    <span className="mt-1 block truncate text-sm font-semibold">{row.title}</span>
                    <span className="mt-0.5 block truncate text-[10px] text-muted">
                      {zoneLabel(row.zoneId)}
                      {row.assignee ? ` · ${row.assignee}` : " · unassigned"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
          {followUps.next
            ? `${followUps.next.ref} is the nearest promise (${followUps.next.followUpOn}).`
            : "Schedule a date from any ticket card to keep the promise visible."}{" "}
          <Link href="/board" className="font-semibold text-brand hover:underline">
            Open the board
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="dashboard-recurring" className="card mt-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="dashboard-recurring" className="font-display text-xl font-semibold">
              Recurring issues
            </h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              Active tickets on a spot this team already fixed in the last 60 days.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <span className="count-chip">
              <Repeat2 aria-hidden="true" className="h-3.5 w-3.5" />
              {recurring.length} active {recurring.length === 1 ? "repeat" : "repeats"}
            </span>
            {multiFix > 0 && (
              <span className="count-chip border-warn/40 text-warn">{multiFix} fixed twice+</span>
            )}
          </div>
        </div>
        {recurring.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
            No active ticket repeats an earlier fix. First fixes are holding.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {recurring.slice(0, 4).map(({ report, info }) => (
              <li key={report.id}>
                <Link
                  href={`/track?ref=${encodeURIComponent(report.ref)}`}
                  className="flex items-start gap-3 rounded-xl border border-warn/30 bg-warn-soft/40 p-3 transition hover:border-warn/60"
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-warn/40 bg-card text-warn"
                  >
                    <Repeat2 className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold tracking-wide text-muted">
                        {report.ref}
                      </span>
                      <UrgencyBadge urgency={report.urgency} />
                    </span>
                    <span className="mt-1 block truncate text-sm font-semibold">{report.title}</span>
                    <span className="mt-0.5 block truncate text-[10px] text-muted">
                      {zoneLabel(report.zoneId)} · {info.count} earlier{" "}
                      {info.count === 1 ? "fix" : "fixes"} · last fixed {info.daysSinceLastFix}{" "}
                      {info.daysSinceLastFix === 1 ? "day" : "days"} before this report
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
          {recurring.length > 0
            ? "A repeat means the first fix did not hold — check the prior resolution before sending the same crew."
            : "Repeat tickets are flagged against earlier resolutions in the same zone and category."}{" "}
          <Link href="/board" className="font-semibold text-brand hover:underline">
            Open the board
          </Link>
          .
        </p>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_1fr] lg:items-start">
        <section aria-labelledby="dashboard-fixes" className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="dashboard-fixes" className="font-display text-xl font-semibold">
              Recently fixed
            </h2>
            <Link
              href="/impact"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
            >
              Full impact log
              <ArrowRight aria-hidden="true" className="h-3 w-3" />
            </Link>
          </div>
          {impact.resolved.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
              No resolutions yet. Claim a ticket from the board to close the loop.
            </p>
          ) : (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {impact.resolved.slice(0, 4).map((report) => (
                <li
                  key={report.id}
                  className="rounded-xl border border-line bg-paper/60 p-3"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <UrgencyBadge urgency={report.urgency} />
                    <span className="text-[11px] font-semibold text-muted">{report.ref}</span>
                    {report.resolvedAt && (
                      <span className="ml-auto text-[10px] text-muted">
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
          <p className="mt-3 text-[11px] text-muted">
            Average time to fix:{" "}
            <span className="font-semibold text-ink">
              {avgResolution === null ? "—" : formatDuration(avgResolution)}
            </span>
          </p>
        </section>

        <section aria-labelledby="dashboard-actions" className="card p-4 sm:p-5">
          <h2 id="dashboard-actions" className="font-display text-xl font-semibold">
            Run the workspace
          </h2>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
            Jump straight into the tools coordinators use during a shift.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {ACTIONS.map((action) => {
              const Icon = action.icon;
              const content = (
                <>
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-brand">
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <span className="mt-2 block text-[12px] font-semibold text-ink">
                    {action.label}
                  </span>
                  <span className="block text-[10px] leading-snug text-muted">{action.detail}</span>
                </>
              );
              const className =
                "flex min-h-[5.5rem] flex-col rounded-xl border border-line bg-paper/60 p-3 transition-colors hover:border-brand/40 focus-visible:border-brand";
              return action.download ? (
                <a key={action.href} href={action.href} download className={className}>
                  {content}
                </a>
              ) : (
                <Link key={action.href} href={action.href} className={className}>
                  {content}
                </Link>
              );
            })}
          </div>
          <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
            Public pages stay open to the neighborhood. Only this dashboard and the triage board
            require a coordinator session.
          </p>
        </section>
      </div>

      <section aria-labelledby="dashboard-mode" className="card mt-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <h2
              id="dashboard-mode"
              className="flex items-center gap-1.5 font-display text-xl font-semibold"
            >
              {mode === "demo" ? (
                <FlaskConical aria-hidden="true" className="h-4 w-4 text-brand" />
              ) : (
                <Radio aria-hidden="true" className="h-4 w-4 text-ok" />
              )}
              {meta.heading}
            </h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{meta.blurb}</p>
            <p className="mt-2 flex flex-wrap items-center gap-1.5">
              <span
                className={cx(
                  "count-chip",
                  mode === "demo" ? "border-brand/40 text-brand" : "border-ok/40 text-ok",
                )}
              >
                {mode === "demo" ? "Sample data" : "Real reports"}
              </span>
              <span className="count-chip">
                {mode === "demo" ? "reports.json" : "reports.live.json"}
              </span>
              <span className="count-chip">
                {active.length} {active.length === 1 ? "ticket" : "tickets"} in this workspace
              </span>
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <ModeSwitch mode={mode} />
            {mode === "demo" ? (
              <form action="/api/demo/reset" method="post">
                <input type="hidden" name="next" value="/dashboard" />
                <button type="submit" className="btn btn-secondary text-sm">
                  <RotateCcw aria-hidden="true" className="h-4 w-4" />
                  Reset sample data
                </button>
              </form>
            ) : (
              <Link href="/" className="btn btn-primary text-sm">
                <MessageSquarePlus aria-hidden="true" className="h-4 w-4" />
                File a live report
              </Link>
            )}
          </div>
        </div>
        <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
          Demo and live tickets live in separate stores, so switching modes never mixes them.
          Resetting only clears sample data and restores the seed set.
        </p>
      </section>
    </div>
  );
}
