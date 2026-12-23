const REPORTER_KEY = "civicpulse.reporterId.v1";

export function getReporterId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const existing = window.localStorage.getItem(REPORTER_KEY);
    if (existing) return existing;
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `anon-${Math.random().toString(36).slice(2)}`;
    window.localStorage.setItem(REPORTER_KEY, id);
    return id;
  } catch {
    return null;
  }
}
