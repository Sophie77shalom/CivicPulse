import { AlarmClock, CheckCircle2, Clock, TriangleAlert } from "lucide-react";
import { slaForReport } from "@/lib/domain/sla";
import { formatDuration } from "@/lib/domain/time";
import type { ReportView } from "@/lib/domain/types";
import { theme } from "@/lib/theme/client";
import { cx } from "@/lib/utils";

type SlaReport = Pick<ReportView, "status" | "urgency" | "createdAt" | "firstResponseAt">;

export function SlaChip({
  report,
  now,
  className,
}: {
  report: SlaReport;
  now: Date;
  className?: string;
}) {
  const target = theme.urgency[report.urgency].responseMinutes;
  const info = slaForReport(report, target, now);
  if (info.state === "none") return null;

  const targetLabel = `First-response target: ${formatDuration(target)}`;

  let icon = <Clock aria-hidden="true" className="h-3.5 w-3.5" />;
  let label = `Due in ${formatDuration(info.minutesRemaining)}`;
  let tone = "";

  switch (info.state) {
    case "due_soon":
      icon = <AlarmClock aria-hidden="true" className="h-3.5 w-3.5" />;
      label = `Due in ${formatDuration(info.minutesRemaining)}`;
      tone = "border-warn/40 text-warn";
      break;
    case "overdue":
      icon = <TriangleAlert aria-hidden="true" className="h-3.5 w-3.5" />;
      label = `Overdue by ${formatDuration(info.overdueMinutes)}`;
      tone = "border-danger/40 bg-danger-soft text-danger";
      break;
    case "met":
      icon = <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />;
      label = `Responded in ${formatDuration(info.responseMinutes)}`;
      tone = "border-ok/40 text-ok";
      break;
    case "late":
      icon = <Clock aria-hidden="true" className="h-3.5 w-3.5" />;
      label = `Responded in ${formatDuration(info.responseMinutes)} · late`;
      tone = "border-warn/40 text-warn";
      break;
    case "missed":
      icon = <TriangleAlert aria-hidden="true" className="h-3.5 w-3.5" />;
      label = `Responded after ${formatDuration(target)}`;
      tone = "border-danger/40 bg-danger-soft text-danger";
      break;
    default:
      break;
  }

  return (
    <span className={cx("count-chip", tone, className)} title={targetLabel}>
      {icon}
      <span>
        {label}
        <span className="sr-only"> ({targetLabel.toLowerCase()})</span>
      </span>
    </span>
  );
}
