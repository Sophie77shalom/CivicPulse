"use client";

import {
  CalendarClock,
  CircleCheck,
  Clock,
  FileText,
  Gauge,
  Images,
  LoaderCircle,
  MapPin,
  MessageSquarePlus,
  Repeat2,
  RotateCcw,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useState } from "react";
import {
  ChannelBadge,
  CommunityChip,
  LanguageBadge,
  NeighborsChip,
  StatusBadge,
  TriageSourceNote,
  UrgencyBadge,
} from "@/components/badges";
import { ListenButton } from "@/components/listen-button";
import { SlaChip } from "@/components/sla-chip";
import { followUpLabel, followUpState } from "@/lib/domain/follow-up";
import { minutesBetween, relativeTime } from "@/lib/domain/time";
import { formatDuration } from "@/lib/domain/time";
import type { RecurrenceInfo } from "@/lib/insights/recurrence";
import type { ReportView } from "@/lib/domain/types";
import { theme, zoneLabel } from "@/lib/theme/client";
import { cx } from "@/lib/utils";

type Props = {
  report: ReportView;
  now: number;
  busy: boolean;
  index?: number;
  lite?: boolean;
  recurrence?: RecurrenceInfo;
  onClaim: (report: ReportView) => void;
  onAssign: (report: ReportView) => void;
  onFollowUp: (report: ReportView) => void;
  onResolve: (report: ReportView) => void;
  onReopen: (report: ReportView) => void;
  onDispatch: (report: ReportView) => void;
  onUpdate: (report: ReportView) => void;
  onPriority: (report: ReportView) => void;
};

export function ReportCard({
  report,
  now,
  busy,
  index = 0,
  lite = false,
  recurrence,
  onClaim,
  onAssign,
  onFollowUp,
  onResolve,
  onReopen,
  onDispatch,
  onUpdate,
  onPriority,
}: Props) {
  const [showPhotos, setShowPhotos] = useState(false);
  const followUp =
    report.followUpOn && report.status !== "resolved"
      ? {
          label: followUpLabel(report.followUpOn, new Date(now)),
          state: followUpState(report.followUpOn, new Date(now)),
        }
      : null;
  const listenText = [
    report.title,
    `${theme.urgency[report.urgency].label} urgency.`,
    report.urgencyRationale,
    report.reportCount > 1 ? `${report.reportCount} neighbors reported this.` : "",
    recurrence
      ? `Recurring issue: fixed ${recurrence.count === 1 ? "once" : `${recurrence.count} times`} before in this zone, most recently ${recurrence.daysSinceLastFix} ${
          recurrence.daysSinceLastFix === 1 ? "day" : "days"
        } before this report.`
      : "",
    `${zoneLabel(report.zoneId)}${report.landmark ? `, ${report.landmark}` : ""}.`,
    followUp ? `${followUp.label}.` : "",
    report.status === "resolved" && report.resolutionNote
      ? `Resolution: ${report.resolutionNote}`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article
      aria-labelledby={`report-title-${report.id}`}
      className={cx("report-card card rise p-4 sm:p-5", `urgency-${report.urgency}`)}
      style={{ animationDelay: `${Math.min(index, 7) * 45}ms` }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <UrgencyBadge urgency={report.urgency} />
        <StatusBadge status={report.status} />
        <ChannelBadge channel={report.channel} />
        <LanguageBadge language={report.language} />
        <CommunityChip
          fixedCount={report.fixedCount}
          stillCount={report.stillCount}
          verified={Boolean(report.communityVerifiedAt)}
        />
        {report.triagePending && (
          <span className="status-chip status-in_progress">
            <LoaderCircle aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
            Triaging
          </span>
        )}
        {report.reportCount > 1 && <NeighborsChip count={report.reportCount} />}
        {recurrence && (
          <span
            className="status-chip border-warn/40 bg-warn-soft text-warn"
            title={`This zone and category was fixed ${
              recurrence.count === 1 ? "once" : `${recurrence.count} times`
            } before; this report is a repeat.`}
          >
            <Repeat2 aria-hidden="true" className="h-3.5 w-3.5" />
            Recurring · {recurrence.count} earlier {recurrence.count === 1 ? "fix" : "fixes"}
          </span>
        )}
        <span className="ml-auto text-[11px] font-semibold tracking-wide text-muted">
          {report.ref}
        </span>
      </div>

      <h3
        id={`report-title-${report.id}`}
        className="mt-2.5 font-display text-xl font-semibold leading-snug"
      >
        {report.title}
      </h3>
      <p className="mt-1 line-clamp-2 text-sm italic leading-relaxed text-muted">
        &ldquo;{report.rawText}&rdquo;
      </p>

      <div className="mt-2 flex items-start gap-2">
        <TriageSourceNote source={report.triageSource} />
        <p className="min-w-0 flex-1 text-xs leading-relaxed text-muted">
          {report.urgencyRationale}
        </p>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1">
          <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
          {zoneLabel(report.zoneId)}
        </span>
        {report.landmark && <span className="truncate">{report.landmark}</span>}
        <span className="inline-flex items-center gap-1" suppressHydrationWarning>
          <Clock aria-hidden="true" className="h-3.5 w-3.5" />
          {relativeTime(report.createdAt, new Date(now))}
        </span>
        {report.assignee && (
          <span className="inline-flex items-center gap-1 font-semibold text-info">
            <UserCheck aria-hidden="true" className="h-3.5 w-3.5" />
            {report.assignee}
          </span>
        )}
        <SlaChip report={report} now={new Date(now)} />
        {followUp && (
          <span
            className={cx(
              "inline-flex items-center gap-1 font-semibold",
              followUp.state === "overdue"
                ? "text-danger"
                : followUp.state === "today"
                  ? "text-warn"
                  : "text-muted",
            )}
          >
            <CalendarClock aria-hidden="true" className="h-3.5 w-3.5" />
            {followUp.label}
          </span>
        )}
      </div>

      {(report.hasPhoto || report.hasAfterPhoto) && lite && !showPhotos && (
        <button
          type="button"
          onClick={() => setShowPhotos(true)}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-paper/50 px-3 text-xs font-semibold text-muted transition-colors hover:text-ink"
        >
          <Images aria-hidden="true" className="h-4 w-4" />
          Photos hidden in lite mode · tap to load
          {report.hasAfterPhoto ? " before + after" : " before"}
        </button>
      )}

      {(report.hasPhoto || report.hasAfterPhoto) && (!lite || showPhotos) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {report.hasPhoto && (
            <figure className="w-fit">
              <a
                href={`/api/reports/${report.id}/photo`}
                target="_blank"
                rel="noreferrer"
                className="block"
                aria-label="Open the before photo in a new tab"
              >
                <img
                  src={`/api/reports/${report.id}/photo`}
                  alt={`Before photo attached to: ${report.title}`}
                  loading="lazy"
                  className="h-24 w-36 rounded-xl border border-line object-cover"
                />
              </a>
              <figcaption className="mt-1 text-[11px] font-semibold text-muted">Before</figcaption>
            </figure>
          )}
          {report.hasAfterPhoto && (
            <figure className="w-fit">
              <a
                href={`/api/reports/${report.id}/photo?variant=after`}
                target="_blank"
                rel="noreferrer"
                className="block"
                aria-label="Open the after photo in a new tab"
              >
                <img
                  src={`/api/reports/${report.id}/photo?variant=after`}
                  alt={`After photo proving the fix for: ${report.title}`}
                  loading="lazy"
                  className="h-24 w-36 rounded-xl border border-ok/40 object-cover"
                />
              </a>
              <figcaption className="mt-1 text-[11px] font-semibold text-ok">After</figcaption>
            </figure>
          )}
        </div>
      )}

      {report.status === "resolved" && report.resolutionNote && (
        <div className="mt-3 rounded-xl border border-ok/30 bg-ok-soft p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ok">
            <CircleCheck aria-hidden="true" className="h-3.5 w-3.5" />
            Resolution
          </p>
          <p className="mt-1 text-sm leading-relaxed">{report.resolutionNote}</p>
          {report.resolvedAt && (
            <p className="mt-1 text-[11px] text-muted" suppressHydrationWarning>
              Closed {relativeTime(report.resolvedAt, new Date(now))} ·{" "}
              {formatDuration(minutesBetween(report.createdAt, report.resolvedAt))} after report
            </p>
          )}
        </div>
      )}

      <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {report.status === "open" && (
          <>
            <button
              type="button"
              onClick={() => onClaim(report)}
              disabled={busy}
              className="btn btn-primary text-sm"
            >
              {busy ? (
                <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <UserCheck aria-hidden="true" className="h-4 w-4" />
              )}
              {busy ? "Claiming…" : "Claim & start"}
            </button>
            <button
              type="button"
              onClick={() => onResolve(report)}
              disabled={busy}
              className="btn btn-secondary text-sm"
            >
              <CircleCheck aria-hidden="true" className="h-4 w-4" />
              Resolve
            </button>
          </>
        )}
        {report.status === "in_progress" && (
          <button
            type="button"
            onClick={() => onResolve(report)}
            disabled={busy}
            className="btn btn-primary text-sm"
          >
            {busy ? (
              <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <CircleCheck aria-hidden="true" className="h-4 w-4" />
            )}
            {busy ? "Saving…" : "Mark resolved"}
          </button>
        )}
        {report.status === "resolved" && (
          <button
            type="button"
            onClick={() => onReopen(report)}
            disabled={busy}
            className="btn btn-secondary text-sm"
            title="Move this ticket back to the open queue"
          >
            {busy ? (
              <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
            )}
            Reopen
          </button>
        )}
        {(report.status === "open" || report.status === "in_progress") && (
          <button
            type="button"
            onClick={() => onAssign(report)}
            className="btn btn-secondary text-sm"
            title="Assign this ticket to someone on the team roster"
          >
            <UserPlus aria-hidden="true" className="h-4 w-4" />
            {report.assignee ? "Reassign" : "Assign"}
          </button>
        )}
        {(report.status === "open" || report.status === "in_progress") && (
          <button
            type="button"
            onClick={() => onFollowUp(report)}
            className="btn btn-secondary text-sm"
            title="Promise a public follow-up date neighbors can see"
          >
            <CalendarClock aria-hidden="true" className="h-4 w-4" />
            {report.followUpOn ? "Follow-up date" : "Set follow-up"}
          </button>
        )}
        {(report.status === "open" || report.status === "in_progress") && (
          <button
            type="button"
            onClick={() => onDispatch(report)}
            className="btn btn-secondary text-sm"
            title="Generate an agency ticket and a volunteer callout"
          >
            <FileText aria-hidden="true" className="h-4 w-4" />
            Dispatch packet
          </button>
        )}
        {report.status !== "resolved" && (
          <button
            type="button"
            onClick={() => onPriority(report)}
            className="btn btn-ghost text-sm"
            title="Override the AI priority with a documented reason"
          >
            <Gauge aria-hidden="true" className="h-4 w-4" />
            Priority
          </button>
        )}
        <button
          type="button"
          onClick={() => onUpdate(report)}
          className="btn btn-ghost text-sm"
          title="Post a public update visible on the tracker"
        >
          <MessageSquarePlus aria-hidden="true" className="h-4 w-4" />
          Public update
        </button>
        <div className="ml-auto">
          <ListenButton text={listenText} />
        </div>
      </div>
    </article>
  );
}
