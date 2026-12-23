import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CircleCheck,
  Clock,
  History,
  MapPin,
  Megaphone,
  Repeat2,
  Share2,
  TriangleAlert,
  Users,
} from "lucide-react";
import {
  CategoryChip,
  ChannelBadge,
  LanguageBadge,
  StatusBadge,
  UrgencyBadge,
} from "@/components/badges";
import { CategoryIcon } from "@/components/category-icon";
import { ListenButton } from "@/components/listen-button";
import { SlaChip } from "@/components/sla-chip";
import { TrackForm } from "@/components/track/track-form";
import { VerifyButtons } from "@/components/track/verify-buttons";
import type { ReportChannel, ReportLanguage } from "@/lib/domain/constants";
import { followUpLabel, followUpState, formatDateKey } from "@/lib/domain/follow-up";
import { slaForReport } from "@/lib/domain/sla";
import { formatDuration, formatShortDate } from "@/lib/domain/time";
import {
  countVerifications,
  type MergedSummary,
  type Report,
  type TimelineEventType,
} from "@/lib/domain/types";
import { getActiveReportService } from "@/lib/reports/active";
import { findRecurrences, type RecurrenceInfo } from "@/lib/insights/recurrence";
import { findCategory, theme, zoneLabel } from "@/lib/theme/client";
import { cx } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Track a report",
  description: "Look up a CivicPulse ticket by its reference and follow the fix.",
};

const TIMELINE_LABEL: Record<TimelineEventType, string> = {
  submitted: "Report received",
  triaged: "Triaged and queued",
  duplicate_reported: "Another neighbor added",
  claimed: "Coordinator started work",
  assigned: "Coordinator assigned",
  update: "Public update",
  urgency_changed: "Priority changed",
  follow_up_set: "Follow-up scheduled",
  follow_up_cleared: "Follow-up cleared",
  resolved: "Resolved",
  reopened: "Reopened",
  verified_still: "Neighbor confirmed it is still happening",
  verified_fixed: "Neighbor confirmed the fix",
};

const CHANNEL_LABEL: Record<ReportChannel, string> = {
  web: "the web form",
  sms: "SMS",
  whatsapp: "WhatsApp",
};

const LANGUAGE_LABEL: Record<ReportLanguage, string> = {
  en: "English",
  sw: "Kiswahili",
};

type Step = { label: string; at: string | null; state: "done" | "current" | "pending" };

function StatusSteps({ report }: { report: Report }) {
  const steps: Step[] = [
    { label: "Reported", at: report.createdAt, state: "done" },
    {
      label: "In progress",
      at: report.firstResponseAt,
      state: report.status === "open" ? "current" : "done",
    },
    {
      label: "Resolved",
      at: report.resolvedAt,
      state: report.status === "resolved" ? "done" : "pending",
    },
  ];

  return (
    <ol className="mt-4 grid grid-cols-3 gap-2">
      {steps.map((step, index) => (
        <li key={step.label} className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={cx(
                "grid h-8 w-8 flex-none place-items-center rounded-full border-2 text-xs font-bold",
                step.state === "done"
                  ? "border-brand bg-brand text-on-brand"
                  : step.state === "current"
                    ? "border-brand bg-surface text-brand"
                    : "border-line bg-raise text-faint",
              )}
            >
              {step.state === "done" ? (
                <Check aria-hidden="true" className="h-4 w-4" />
              ) : (
                index + 1
              )}
            </span>
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={cx(
                  "h-0.5 min-w-4 flex-1 rounded-full",
                  steps[index + 1].state !== "pending" ? "bg-brand" : "bg-line",
                )}
              />
            )}
          </div>
          <p
            className={cx(
              "mt-1.5 truncate text-xs font-semibold",
              step.state === "pending" ? "text-faint" : "text-ink",
            )}
          >
            {step.label}
          </p>
          {step.at && (
            <p className="text-[11px] leading-snug text-muted">
              {formatShortDate(step.at, theme.app.locale)}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

function PhotoFigure({
  report,
  variant,
}: {
  report: Report;
  variant: "before" | "after";
}) {
  const after = variant === "after";
  const src = after
    ? `/api/reports/${report.id}/photo?variant=after`
    : `/api/reports/${report.id}/photo`;
  return (
    <figure>
      <a
        href={src}
        target="_blank"
        rel="noreferrer"
        className="block"
        aria-label={`Open the ${variant} photo in a new tab`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`${after ? "After" : "Before"} photo for: ${report.title}`}
          className={cx(
            "h-40 w-full rounded-xl border object-cover",
            after ? "border-ok/40" : "border-line",
          )}
        />
      </a>
      <figcaption
        className={cx(
          "mt-1 text-[11px] font-semibold",
          after ? "text-ok" : "text-muted",
        )}
      >
        {after ? "After — proof of fix" : "Before — as reported"}
      </figcaption>
    </figure>
  );
}

function TicketDetail({
  report,
  requestedRef,
  mergedFromRefs,
  mergedSummary,
  recurrence,
  now,
}: {
  report: Report;
  requestedRef: string;
  mergedFromRefs: string[];
  mergedSummary: MergedSummary | null;
  recurrence: RecurrenceInfo | null;
  now: Date;
}) {
  const category = findCategory(report.categoryId);
  const target = theme.urgency[report.urgency].responseMinutes;
  const sla = slaForReport(report, target, now);
  const community = countVerifications(report);

  const slaDetail =
    sla.state === "overdue"
      ? `Past the ${formatDuration(target)} first-response target by ${formatDuration(sla.overdueMinutes)}.`
      : sla.state === "due_soon" || sla.state === "on_track"
        ? `First response due ${formatShortDate(sla.dueAt, theme.app.locale)} · ${formatDuration(sla.minutesRemaining)} left.`
        : sla.state === "met"
          ? `First response in ${formatDuration(sla.responseMinutes)}, within the ${formatDuration(target)} target.`
          : sla.state === "late" || sla.state === "missed"
            ? `First response in ${formatDuration(sla.responseMinutes)}, outside the ${formatDuration(target)} target.`
            : "No first response logged yet.";

  const merged =
    requestedRef.toUpperCase() !== report.ref.toUpperCase() ? requestedRef.toUpperCase() : null;

  const latestUpdate = [...report.timeline].reverse().find((event) => event.type === "update");

  const promise =
    report.followUpOn && report.status !== "resolved"
      ? {
          date: report.followUpOn,
          label: followUpLabel(report.followUpOn, now),
          state: followUpState(report.followUpOn, now),
        }
      : null;

  const listenText = [
    `Ticket ${report.ref}.`,
    report.title,
    `${theme.urgency[report.urgency].label} urgency.`,
    `Status: ${report.status === "in_progress" ? "in progress" : report.status}.`,
    report.urgencyRationale,
    `Reported: ${report.rawText}`,
    promise
      ? `Follow-up promised for ${formatDateKey(promise.date)}. ${promise.label}.`
      : "",
    recurrence
      ? `Recurring issue. This zone and category was fixed ${
          recurrence.count === 1 ? "once" : `${recurrence.count} times`
        } before this report; the last fix was ${recurrence.daysSinceLastFix} ${
          recurrence.daysSinceLastFix === 1 ? "day" : "days"
        } earlier.`
      : "",
    latestUpdate?.note ? `Latest update: ${latestUpdate.note}` : "",
    report.resolutionNote ? `Resolution: ${report.resolutionNote}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article className="card mt-4 overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface/70 px-4 py-3 sm:px-5">
        <span className="text-xs font-bold tracking-wide text-muted">{report.ref}</span>
        <ChannelBadge channel={report.channel} />
        <LanguageBadge language={report.language} />
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <UrgencyBadge urgency={report.urgency} />
          <StatusBadge status={report.status} />
        </span>
      </div>

      <div className="p-4 sm:p-5">
        {merged && (
          <p className="mb-3 flex items-start gap-2 rounded-xl border border-info/30 bg-info-soft p-3 text-sm text-info">
            <CircleCheck aria-hidden="true" className="mt-0.5 h-4 w-4 flex-none" />
            <span>
              Reference {merged} was grouped into <strong>{report.ref}</strong>, the active ticket
              for this issue.
            </span>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <CategoryChip
            icon={<CategoryIcon name={category?.icon ?? "tag"} className="h-3.5 w-3.5" />}
            label={category?.label ?? report.categoryId}
          />
          {report.reportCount > 1 && (
            <span className="count-chip">
              {report.reportCount} neighbors reporting
            </span>
          )}
        </div>

        <h2 className="mt-2.5 font-display text-2xl font-semibold leading-snug sm:text-3xl">
          {report.title}
        </h2>
        <p className="mt-1.5 text-sm italic leading-relaxed text-muted">
          &ldquo;{report.rawText}&rdquo;
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
            {zoneLabel(report.zoneId)}
          </span>
          {report.landmark && <span className="truncate">{report.landmark}</span>}
          <span className="inline-flex items-center gap-1">
            <Clock aria-hidden="true" className="h-3.5 w-3.5" />
            Reported {formatShortDate(report.createdAt, theme.app.locale)}
          </span>
        </div>

        <div className="mt-4 rounded-xl border border-line bg-paper/60 px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold">
              {theme.urgency[report.urgency].label} target:{" "}
              {theme.urgency[report.urgency].responseTarget}
            </span>
            <SlaChip report={report} now={now} />
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">{slaDetail}</p>
        </div>

        {promise && (
          <div
            className={cx(
              "mt-4 rounded-xl border p-3.5",
              promise.state === "overdue" && "border-danger/30 bg-danger-soft",
              promise.state === "today" && "border-warn/40 bg-warn-soft",
              promise.state === "upcoming" && "border-brand/30 bg-brand-soft/40",
            )}
          >
            <p
              className={cx(
                "flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide",
                promise.state === "overdue"
                  ? "text-danger"
                  : promise.state === "today"
                    ? "text-warn"
                    : "text-brand",
              )}
            >
              <CalendarClock aria-hidden="true" className="h-3.5 w-3.5" />
              Follow-up promised
            </p>
            <p className="mt-1 text-sm leading-relaxed">
              The team promised to check back on{" "}
              <strong className="font-semibold">{formatDateKey(promise.date)}</strong>.{" "}
              {promise.state === "overdue"
                ? "That date has passed, so this ticket is now late on its promise."
                : promise.state === "today"
                  ? "That promised date is today."
                  : `That is ${promise.label.replace("Follow-up ", "")} from now.`}
            </p>
          </div>
        )}

        {recurrence && (
          <div className="mt-4 rounded-xl border border-warn/40 bg-warn-soft p-3.5">
            <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-warn">
              <Repeat2 aria-hidden="true" className="h-3.5 w-3.5" />
              This issue came back
            </p>
            <p className="mt-1 text-sm leading-relaxed">
              The same problem in this zone was fixed{" "}
              {recurrence.count === 1 ? "once" : `${recurrence.count} times`} before this report.
              The last fix was{" "}
              <strong className="font-semibold">
                {formatShortDate(recurrence.lastFixedAt, theme.app.locale)}
              </strong>
              , {recurrence.daysSinceLastFix}{" "}
              {recurrence.daysSinceLastFix === 1 ? "day" : "days"} before this one.
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {recurrence.priorFixes.map((fix) => (
                <li key={fix.id}>
                  <Link
                    href={`/track?ref=${encodeURIComponent(fix.ref)}`}
                    className="count-chip transition-colors hover:border-warn/50 hover:text-warn"
                    title={fix.resolutionNote ?? fix.title}
                  >
                    {fix.ref} · {formatShortDate(fix.resolvedAt, theme.app.locale)}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-muted">
              Earlier fixes are public. Use them to escalate the root cause instead of repeating the
              same patch.
            </p>
          </div>
        )}

        {report.reportCount > 1 && (
          <div className="mt-4 rounded-xl border border-info/30 bg-info-soft p-3.5">
            <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-info">
              <Users aria-hidden="true" className="h-3.5 w-3.5" />
              {report.reportCount} neighbors reported this issue
            </p>
            <p className="mt-1 text-sm leading-relaxed">
              {mergedSummary
                ? `${mergedSummary.count} duplicate ${
                    mergedSummary.count === 1 ? "report was" : "reports were"
                  } grouped into this ticket from ${mergedSummary.channels
                    .map((channel) => CHANNEL_LABEL[channel])
                    .join(", ")}.`
                : "Duplicate reports are grouped into one ticket so crews fix it once."}
            </p>
            {mergedSummary && (
              <p className="mt-1 text-[11px] text-muted">
                Copies arrived {formatShortDate(mergedSummary.firstAt, theme.app.locale)} –{" "}
                {formatShortDate(mergedSummary.lastAt, theme.app.locale)} ·{" "}
                {mergedSummary.languages
                  .map((language) => LANGUAGE_LABEL[language])
                  .join(", ")}
              </p>
            )}
            <p className="mt-1 text-[11px] text-muted">
              Duplicate text stays private; only the shared status, timeline and proof are public.
            </p>
          </div>
        )}

        <StatusSteps report={report} />

        {latestUpdate && (
          <div className="mt-4 rounded-xl border border-brand/30 bg-brand-soft/40 p-3.5">
            <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-brand">
              Latest update
              {latestUpdate.actor && (
                <span className="font-semibold normal-case tracking-normal text-muted">
                  from {latestUpdate.actor}
                </span>
              )}
            </p>
            <p className="mt-1 text-sm leading-relaxed">{latestUpdate.note}</p>
            <p className="mt-1 text-[11px] text-muted">
              {formatShortDate(latestUpdate.at, theme.app.locale)}
            </p>
          </div>
        )}

        <VerifyButtons
          reportId={report.id}
          ticketRef={report.ref}
          fixedCount={community.fixedCount}
          stillCount={community.stillCount}
          verified={Boolean(report.communityVerifiedAt)}
          resolved={report.status === "resolved"}
        />

        {(report.photoDataUrl || report.afterPhotoDataUrl) && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {report.photoDataUrl && <PhotoFigure report={report} variant="before" />}
            {report.afterPhotoDataUrl && <PhotoFigure report={report} variant="after" />}
          </div>
        )}

        {report.status === "resolved" && report.resolutionNote && (
          <div className="mt-4 rounded-xl border border-ok/30 bg-ok-soft p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ok">
              <CircleCheck aria-hidden="true" className="h-3.5 w-3.5" />
              Resolution
            </p>
            <p className="mt-1 text-sm leading-relaxed">{report.resolutionNote}</p>
            {report.resolvedAt && (
              <p className="mt-1 text-[11px] text-muted">
                Closed {formatShortDate(report.resolvedAt, theme.app.locale)}
                {report.assignee ? ` by ${report.assignee}` : ""}
              </p>
            )}
          </div>
        )}

        <section aria-labelledby="ticket-history" className="mt-5">
          <h3 id="ticket-history" className="flex items-center gap-1.5 text-sm font-semibold">
            <History aria-hidden="true" className="h-4 w-4 text-brand" />
            Ticket history
          </h3>
          <ol className="mt-2.5 space-y-2.5 border-l border-line pl-4">
            {report.timeline.map((event, index) => (
              <li key={`${event.at}-${index}`} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-surface bg-brand"
                />
                <p className="text-xs font-semibold">
                  {TIMELINE_LABEL[event.type] ?? event.type}
                  {event.actor ? ` — ${event.actor}` : ""}
                </p>
                <p className="text-[11px] leading-relaxed text-muted">
                  {formatShortDate(event.at, theme.app.locale)}
                  {event.note ? ` · ${event.note}` : ""}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {mergedFromRefs.length > 0 && (
          <p className="mt-4 text-[11px] text-muted">
            Grouped references: {mergedFromRefs.join(", ")}.
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <Link href="/" className="btn btn-secondary text-sm">
            <Megaphone aria-hidden="true" className="h-4 w-4" />
            Report another issue
          </Link>
          <Link href="/impact" className="btn btn-ghost text-sm">
            Impact log
          </Link>
          {report.status === "resolved" && (
            <a
              href={`/api/reports/${report.id}/card`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost text-sm"
            >
              <Share2 aria-hidden="true" className="h-4 w-4" />
              Proof card
            </a>
          )}
          <div className="ml-auto">
            <ListenButton text={listenText} label="Read this ticket aloud" />
          </div>
        </div>
      </div>
    </article>
  );
}

type PageProps = { searchParams: Promise<{ ref?: string | string[] }> };

export default async function TrackPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const rawRef = (Array.isArray(params.ref) ? params.ref[0] : params.ref ?? "").trim();
  const service = await getActiveReportService();
  const found = rawRef ? await service.track(rawRef) : null;

  const all = await service.list();
  const samples = found
    ? []
    : [...all.slice(0, 3), ...all.filter((report) => report.status === "resolved").slice(0, 1)];
  const recurrence = found ? findRecurrences(all).get(found.report.id) ?? null : null;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-20 pt-7 sm:px-6 lg:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">
            Public ticket tracker
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            Where did my report land?
          </h1>
          <p className="mt-2 max-w-xl text-[0.95rem] leading-relaxed text-muted">
            Enter the reference from your confirmation or SMS reply to follow the status, the
            response clock and the proof of the fix.
          </p>
        </div>
        <Link href="/" className="btn btn-secondary text-sm">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Report an issue
        </Link>
      </div>

      <div className="card mt-5 p-4 sm:p-5">
        <TrackForm initialRef={rawRef} />
        <p className="hint mt-2">
          References look like CP-2201. You can also enter just the five characters after CP-.
        </p>
        {samples.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-muted">Try:</span>
            {samples.map((sample) => (
              <Link
                key={sample.id}
                href={`/track?ref=${sample.ref}`}
                className="rounded-full border border-line bg-raise px-2.5 py-1.5 text-[11px] font-semibold text-muted transition-colors hover:border-brand/40 hover:text-ink"
              >
                {sample.ref} · {sample.status === "resolved" ? "resolved" : "open"}
              </Link>
            ))}
          </div>
        )}
      </div>

      {rawRef && !found && (
        <div className="card mt-4 border-warn/40 bg-warn-soft p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-raise text-warn">
              <TriangleAlert aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-xl font-semibold">
                No ticket found for “{rawRef}”
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Check the reference — it is five characters after CP-. A text report can take a few
                seconds to appear after the reply.
              </p>
            </div>
          </div>
        </div>
      )}

      {found && (
        <TicketDetail
          report={found.report}
          requestedRef={found.requestedRef}
          mergedFromRefs={found.mergedFromRefs}
          mergedSummary={found.mergedSummary}
          recurrence={recurrence}
          now={new Date()}
        />
      )}

      {!rawRef && (
        <aside className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-dashed border-line p-3.5">
            <p className="text-xs font-semibold">Every update is timestamped</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Submissions, triage, claims and resolutions all appear in the ticket history.
            </p>
          </div>
          <div className="rounded-xl border border-dashed border-line p-3.5">
            <p className="text-xs font-semibold">Response clocks are public</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Each urgency level has a first-response target; overdue tickets are flagged on the
              board.
            </p>
          </div>
          <div className="rounded-xl border border-dashed border-line p-3.5">
            <p className="text-xs font-semibold">Proof, not promises</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Resolutions can include a before and after photo so neighbors can verify the fix.
            </p>
          </div>
        </aside>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-muted">
        <Link
          href="/board"
          className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
        >
          Open the triage board
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
        <span aria-hidden="true">·</span>
        <Link
          href="/text"
          className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
        >
          Report by text instead
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
