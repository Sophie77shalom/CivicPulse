const DAY_MS = 86_400_000;

/** UTC calendar day, e.g. "2026-11-24". */
export function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseDateKey(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  return dateKey(date) === value ? date : null;
}

export function addDays(now: Date, days: number): string {
  return dateKey(new Date(now.getTime() + days * DAY_MS));
}

export function daysUntilDate(value: string, now: Date): number {
  const date = parseDateKey(value);
  if (!date) return 0;
  const today = new Date(`${dateKey(now)}T00:00:00.000Z`);
  return Math.round((date.getTime() - today.getTime()) / DAY_MS);
}

export type FollowUpState = "overdue" | "today" | "upcoming";

export function followUpState(value: string, now: Date): FollowUpState {
  const days = daysUntilDate(value, now);
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  return "upcoming";
}

export function followUpLabel(value: string, now: Date): string {
  const days = daysUntilDate(value, now);
  if (days < 0) {
    const late = Math.abs(days);
    return `Follow-up overdue by ${late} ${late === 1 ? "day" : "days"}`;
  }
  if (days === 0) return "Follow-up due today";
  return `Follow-up in ${days} ${days === 1 ? "day" : "days"}`;
}

const DAY_FORMAT = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** Renders a date key as "Tue, Nov 24" without drifting across time zones. */
export function formatDateKey(value: string): string {
  const date = parseDateKey(value);
  return date ? DAY_FORMAT.format(date) : value;
}
