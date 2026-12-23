export const URGENCIES = ["critical", "high", "medium", "low"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const REPORT_STATUSES = ["open", "in_progress", "resolved", "merged"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_CHANNELS = ["web", "sms", "whatsapp"] as const;
export type ReportChannel = (typeof REPORT_CHANNELS)[number];

export const REPORT_LANGUAGES = ["en", "sw"] as const;
export type ReportLanguage = (typeof REPORT_LANGUAGES)[number];

export const VERIFICATION_VERDICTS = ["still", "fixed"] as const;
export type VerificationVerdict = (typeof VERIFICATION_VERDICTS)[number];

export const URGENCY_WEIGHT: Record<Urgency, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export const OPEN_STATUSES: ReportStatus[] = ["open", "in_progress"];
