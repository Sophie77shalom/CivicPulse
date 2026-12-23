export type AppMode = "demo" | "live";

export const MODE_COOKIE = "civicpulse_mode";
export const MODE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
export const DEFAULT_MODE: AppMode = "demo";

export const MODES: readonly AppMode[] = ["demo", "live"];

export function normalizeMode(value: string | null | undefined): AppMode | null {
  const clean = value?.trim().toLowerCase();
  return clean === "demo" || clean === "live" ? clean : null;
}

export function resolveMode(
  cookieValue: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
): AppMode {
  return normalizeMode(cookieValue) ?? normalizeMode(env.CIVICPULSE_MODE) ?? DEFAULT_MODE;
}

export function dataFileName(mode: AppMode): string {
  return mode === "live" ? "reports.live.json" : "reports.json";
}

export type ModeMeta = {
  mode: AppMode;
  label: string;
  heading: string;
  blurb: string;
  footer: string;
  seeded: boolean;
};

const META: Record<AppMode, ModeMeta> = {
  demo: {
    mode: "demo",
    label: "Demo",
    heading: "Demo workspace",
    blurb:
      "Seeded sample tickets for walkthroughs. Anything you submit here stays in the demo store.",
    footer: "EvoHacks 2 demo workspace · seeded data",
    seeded: true,
  },
  live: {
    mode: "live",
    label: "Live",
    heading: "Live workspace",
    blurb:
      "Real reports only. Nothing is seeded, and demo tickets are stored separately.",
    footer: "Live workspace · real submissions only",
    seeded: false,
  },
};

export function modeMeta(mode: AppMode): ModeMeta {
  return META[mode];
}

export function safeNextPath(value: string | null | undefined, fallback = "/"): string {
  const clean = value?.trim() ?? "";
  if (!clean.startsWith("/") || clean.startsWith("//") || /[\\\r\n]/.test(clean)) {
    return fallback;
  }
  return clean;
}

export function modeCookie(mode: AppMode) {
  return {
    name: MODE_COOKIE,
    value: mode,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MODE_COOKIE_MAX_AGE,
  };
}
