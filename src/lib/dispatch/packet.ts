import type { Report } from "@/lib/domain/types";
import { formatDuration, minutesBetween } from "@/lib/domain/time";
import type { Theme } from "@/lib/theme/schema";

export type DispatchSource = "ai" | "rules";

export type DispatchPacket = {
  ref: string;
  title: string;
  urgencyLabel: string;
  zoneLabel: string;
  categoryLabel: string;
  neighbors: number;
  agencySubject: string;
  agencyBody: string;
  volunteerBrief: string;
  source: DispatchSource;
  generatedAt: string;
};

const TOOLKIT: Record<string, string> = {
  infrastructure: "shovels, gloves, boots and a torch",
  safety: "gloves, a torch and a high-visibility vest",
  supplies: "water containers, a hand truck and gloves",
  accessibility: "gloves, a pry bar and a tape measure",
  environment: "bags, gloves, a broom and a pickup",
};

const AGENCY_ACTION = {
  critical: "Dispatch an emergency crew immediately and confirm arrival in the tracker.",
  high: "Schedule a same-day crew and confirm arrival in the tracker.",
  medium: "Schedule a crew this week and post the planned date in the tracker.",
  low: "Add this to the next routine sweep and post the date in the tracker.",
} as const;

function safetyLine(urgency: Report["urgency"]): string {
  if (urgency === "critical") {
    return "SAFETY: Critical — do not approach or touch anything. Keep people back and wait for trained responders.";
  }
  if (urgency === "high") {
    return "SAFETY: Wear gloves and boots, avoid standing water and moving traffic, and work in pairs.";
  }
  return "SAFETY: Wear gloves, work in pairs, and stop if conditions change.";
}

export function buildDispatchPacket(
  report: Report,
  theme: Theme,
  now: Date = new Date(),
): DispatchPacket {
  const zoneLabel =
    theme.zones.find((zone) => zone.id === report.zoneId)?.label ?? report.zoneId;
  const categoryLabel =
    theme.categories.find((category) => category.id === report.categoryId)?.label ??
    report.categoryId;
  const urgency = theme.urgency[report.urgency];
  const age = formatDuration(minutesBetween(report.createdAt, now.toISOString()));
  const place = `${zoneLabel}${report.landmark ? ` — ${report.landmark}` : ""}`;
  const neighbors =
    report.reportCount === 1 ? "1 neighbor" : `${report.reportCount} neighbors`;
  const toolkit = TOOLKIT[report.categoryId] ?? "gloves, boots and a torch";
  const volunteers = Math.min(4, Math.max(2, report.reportCount));
  const photoLine = report.photoDataUrl ? "1 before photo is attached." : "No photo attached.";

  const agencyBody = [
    `INCIDENT BRIEF — ${report.ref}`,
    `Priority: ${urgency.label} (${urgency.responseTarget})`,
    `Location: ${place}`,
    `Category: ${categoryLabel}`,
    `Reported: ${age} ago by ${neighbors} via ${report.channel}`,
    "",
    `Issue: ${report.title}`,
    `Resident words: "${report.rawText}"`,
    `Severity rationale: ${report.urgencyRationale}`,
    "",
    `Evidence: ${photoLine} Public record: /track?ref=${report.ref}`,
    `Requested action: ${AGENCY_ACTION[report.urgency]}`,
  ].join("\n");

  const volunteerBrief = [
    `MICRO-BRIEF — ${report.ref}`,
    `• NEED: ${volunteers} volunteers with ${toolkit} at ${place}. Target: ${urgency.responseTarget}.`,
    `• DO: ${report.title}. Check in with the coordinator before starting and log what you clear.`,
    `• ${safetyLine(report.urgency)}`,
    `Reply with your name and ETA to claim a slot.`,
  ].join("\n");

  return {
    ref: report.ref,
    title: report.title,
    urgencyLabel: urgency.label,
    zoneLabel,
    categoryLabel,
    neighbors: report.reportCount,
    agencySubject: `[${urgency.label}] ${report.title} — ${zoneLabel} (${report.ref})`,
    agencyBody,
    volunteerBrief,
    source: "rules",
    generatedAt: now.toISOString(),
  };
}
