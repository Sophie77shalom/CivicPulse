import { createHash } from "node:crypto";

export type AuthConfig = {
  username: string;
  password: string;
  displayName: string;
  secret: string;
  demo: boolean;
};

const DEMO_USER = "coordinator";
const DEMO_PASSWORD = "civicpulse";
const DEMO_NAME = "Demo Coordinator";

let warnedAboutSecret = false;

export function resolveAuthConfig(
  env: Record<string, string | undefined> = process.env,
): AuthConfig {
  const username = env.CIVICPULSE_AUTH_USER?.trim() || DEMO_USER;
  const password = env.CIVICPULSE_AUTH_PASSWORD?.trim() || DEMO_PASSWORD;
  const displayName = env.CIVICPULSE_AUTH_NAME?.trim() || DEMO_NAME;
  const explicitSecret = env.CIVICPULSE_SESSION_SECRET?.trim();

  if (!explicitSecret && env.NODE_ENV === "production" && !warnedAboutSecret) {
    warnedAboutSecret = true;
    console.warn(
      "[civicpulse] CIVICPULSE_SESSION_SECRET is not set. Falling back to a derived demo secret — set it before deploying.",
    );
  }

  const secret =
    explicitSecret ??
    createHash("sha256").update(`civicpulse-demo|${username}|${password}`).digest("hex");

  return {
    username,
    password,
    displayName,
    secret,
    demo: username === DEMO_USER && password === DEMO_PASSWORD,
  };
}
