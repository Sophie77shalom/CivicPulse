import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { resolveAuthConfig } from "@/lib/auth/config";
import { getSession } from "@/lib/auth/server";
import { safeNextPath } from "@/lib/auth/session";
import { getActiveMode } from "@/lib/mode/server";
import { theme } from "@/lib/theme/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Coordinator sign in",
  description: "Sign in to claim tickets, record fixes, and run the CivicPulse triage board.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  const next = safeNextPath(rawNext);

  const session = await getSession();
  if (session) redirect(next);

  const config = resolveAuthConfig();
  const demo = config.demo ? { username: config.username, password: config.password } : null;
  const mode = await getActiveMode();

  return (
    <LoginForm
      next={next}
      demo={demo}
      liveDemoCredentials={mode === "live" && config.demo}
      appName={theme.app.name}
      tagline={theme.app.tagline}
    />
  );
}
