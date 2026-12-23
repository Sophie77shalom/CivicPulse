import type { ReactNode } from "react";
import {
  Circle,
  CircleCheck,
  Clock,
  Languages,
  MessageCircle,
  MessageSquare,
  Scale,
  Sparkles,
  TriangleAlert,
  Users,
} from "lucide-react";
import type {
  ReportChannel,
  ReportLanguage,
  ReportStatus,
  Urgency,
} from "@/lib/domain/constants";
import type { TriageSource } from "@/lib/domain/types";
import { theme } from "@/lib/theme/client";
import { cx } from "@/lib/utils";

export function UrgencyBadge({ urgency, className }: { urgency: Urgency; className?: string }) {
  const Icon = urgency === "critical" || urgency === "high" ? TriangleAlert : Circle;
  return (
    <span className={cx("urgency-chip", `urgency-${urgency}`, className)}>
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      {theme.urgency[urgency].label}
    </span>
  );
}

const STATUS_LABEL: Record<Exclude<ReportStatus, "merged">, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
};

export function StatusBadge({ status }: { status: ReportStatus }) {
  if (status === "merged") return null;
  const Icon = status === "resolved" ? CircleCheck : status === "in_progress" ? Clock : Circle;
  return (
    <span className={cx("status-chip", `status-${status}`)}>
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function NeighborsChip({ count }: { count: number }) {
  return (
    <span className="count-chip">
      <Users aria-hidden="true" className="h-3.5 w-3.5" />
      <span>
        {count === 1 ? "1 neighbor reported" : `${count} neighbors reported`}
      </span>
    </span>
  );
}

export function TriageSourceNote({ source }: { source: TriageSource }) {
  const Icon = source === "ai" ? Sparkles : Scale;
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted">
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      {source === "ai" ? "AI triaged" : "Rule-based triage"}
    </span>
  );
}

export function CategoryChip({
  icon,
  label,
}: {
  icon: ReactNode;
  label: string;
}) {
  return (
    <span className="count-chip">
      {icon}
      {label}
    </span>
  );
}

export function ChannelBadge({ channel }: { channel: ReportChannel }) {
  if (channel === "web") return null;
  const whatsapp = channel === "whatsapp";
  const Icon = whatsapp ? MessageCircle : MessageSquare;
  return (
    <span
      className="count-chip border-brand/40 text-brand"
      title={whatsapp ? "Submitted through WhatsApp" : "Submitted by text message"}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      {whatsapp ? "WhatsApp report" : "SMS report"}
    </span>
  );
}

export function LanguageBadge({ language }: { language: ReportLanguage }) {
  if (language === "en") return null;
  return (
    <span className="count-chip border-accent/40 text-accent" title="Original wording preserved">
      <Languages aria-hidden="true" className="h-3.5 w-3.5" />
      Kiswahili · original
    </span>
  );
}

export function CommunityChip({
  fixedCount,
  stillCount,
  verified,
}: {
  fixedCount: number;
  stillCount: number;
  verified: boolean;
}) {
  if (verified) {
    return (
      <span className="count-chip border-ok/50 text-ok" title="Three neighbors confirmed the fix">
        <CircleCheck aria-hidden="true" className="h-3.5 w-3.5" />
        Neighbors confirmed fixed
      </span>
    );
  }
  if (stillCount > 0) {
    return (
      <span className="count-chip border-warn/40 text-warn">
        <TriangleAlert aria-hidden="true" className="h-3.5 w-3.5" />
        Still happening · {stillCount}
      </span>
    );
  }
  if (fixedCount > 0) {
    return (
      <span className="count-chip border-ok/40 text-ok">
        <CircleCheck aria-hidden="true" className="h-3.5 w-3.5" />
        Fixed confirmed · {fixedCount}/3
      </span>
    );
  }
  return null;
}
