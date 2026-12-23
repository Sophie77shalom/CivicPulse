import type {
  ReportChannel,
  ReportLanguage,
  ReportStatus,
  Urgency,
  VerificationVerdict,
} from "./constants";

export type TriageSource = "ai" | "rules";

export type TimelineEventType =
  | "submitted"
  | "triaged"
  | "duplicate_reported"
  | "verified_still"
  | "verified_fixed"
  | "claimed"
  | "assigned"
  | "update"
  | "follow_up_set"
  | "follow_up_cleared"
  | "urgency_changed"
  | "resolved"
  | "reopened";

export type Verification = {
  token: string;
  verdict: VerificationVerdict;
  at: string;
};

export type TimelineEvent = {
  at: string;
  type: TimelineEventType;
  actor?: string;
  note?: string;
};

export type Report = {
  id: string;
  ref: string;
  createdAt: string;
  updatedAt: string;
  rawText: string;
  title: string;
  categoryId: string;
  zoneId: string;
  landmark: string | null;
  channel: ReportChannel;
  language: ReportLanguage;
  photoDataUrl: string | null;
  afterPhotoDataUrl: string | null;
  urgency: Urgency;
  urgencyRationale: string;
  triageSource: TriageSource;
  triagePending: boolean;
  status: ReportStatus;
  reportCount: number;
  reporterId: string | null;
  assignee: string | null;
  resolutionNote: string | null;
  followUpOn: string | null;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  duplicateOf: string | null;
  verifications: Verification[];
  communityVerifiedAt: string | null;
  lastStillAt: string | null;
  timeline: TimelineEvent[];
};

export type ReportView = Omit<
  Report,
  "photoDataUrl" | "afterPhotoDataUrl" | "verifications"
> & {
  hasPhoto: boolean;
  hasAfterPhoto: boolean;
  fixedCount: number;
  stillCount: number;
};

export type ReportInput = {
  categoryId: string;
  zoneId: string;
  landmark: string | null;
  text: string;
  photoDataUrl: string | null;
  reporterId: string | null;
  channel: ReportChannel;
  language: ReportLanguage;
};

export type TriageResult = {
  title: string;
  urgency: Urgency;
  rationale: string;
  duplicateOf: string | null;
  source: TriageSource;
  confidence?: number;
};

export type SubmitResult = {
  report: Report;
  merged: boolean;
  outcome: TriageResult;
};

export type ReportAction =
  | { type: "claim"; actor: string }
  | { type: "assign"; actor?: string; assignee: string }
  | { type: "set_follow_up"; actor?: string; followUpOn: string | null }
  | { type: "resolve"; actor?: string; note: string; afterPhotoDataUrl?: string | null }
  | { type: "reopen"; actor?: string }
  | { type: "update"; actor?: string; note: string }
  | { type: "set_urgency"; actor?: string; urgency: Urgency; reason: string };

export type MergedSummary = {
  count: number;
  channels: ReportChannel[];
  languages: ReportLanguage[];
  firstAt: string;
  lastAt: string;
};

export type TrackResult = {
  report: Report;
  requestedRef: string;
  mergedFromRefs: string[];
  mergedSummary: MergedSummary | null;
};

export type VerifyResult = {
  report: Report;
  fixedCount: number;
  stillCount: number;
  changed: boolean;
  flagged: boolean;
};

export type CommunityCounts = { fixedCount: number; stillCount: number };

export function countVerifications(report: Pick<Report, "verifications">): CommunityCounts {
  const verifications = report.verifications ?? [];
  return {
    fixedCount: verifications.filter((item) => item.verdict === "fixed").length,
    stillCount: verifications.filter((item) => item.verdict === "still").length,
  };
}

/** Fills fields added after the first demo data was written. */
export function normalizeStoredReport(report: Report): Report {
  return {
    ...report,
    language: report.language ?? "en",
    followUpOn: report.followUpOn ?? null,
    verifications: report.verifications ?? [],
    communityVerifiedAt: report.communityVerifiedAt ?? null,
    lastStillAt: report.lastStillAt ?? null,
  };
}

export type FieldErrors = Record<string, string>;

export type ImpactStats = {
  totalReports: number;
  neighborsReporting: number;
  open: number;
  inProgress: number;
  resolved: number;
  criticalOpen: number;
  avgFirstResponseMinutes: number | null;
  avgResolutionMinutes: number | null;
  resolutionRate: number;
  byCategory: Array<{
    categoryId: string;
    label: string;
    total: number;
    resolved: number;
  }>;
};

export type ImpactData = {
  stats: ImpactStats;
  resolved: ReportView[];
};

export function toReportView(report: Report): ReportView {
  const { photoDataUrl, afterPhotoDataUrl, verifications, ...rest } = report;
  const counts = countVerifications({ verifications });
  return {
    ...rest,
    ...counts,
    hasPhoto: Boolean(photoDataUrl),
    hasAfterPhoto: Boolean(afterPhotoDataUrl),
  };
}
