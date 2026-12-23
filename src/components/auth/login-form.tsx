"use client";

import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  Eye,
  EyeOff,
  FileSpreadsheet,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { cx } from "@/lib/utils";

type Props = {
  next: string;
  demo: { username: string; password: string } | null;
  liveDemoCredentials?: boolean;
  appName: string;
  tagline: string;
};

const CAPABILITIES = [
  {
    icon: ClipboardCheck,
    title: "Claim and close with proof",
    detail: "Every resolution carries a note, a photo, and a public timeline.",
  },
  {
    icon: ShieldCheck,
    title: "Override priority with an audit trail",
    detail: "Humans stay in charge; every change records who and why.",
  },
  {
    icon: FileSpreadsheet,
    title: "Export and report on demand",
    detail: "Download the queue as CSV and publish the weekly digest.",
  },
  {
    icon: CalendarDays,
    title: "Stay ahead of backlogs",
    detail: "First-response targets and overdue tickets surface automatically.",
  },
];

function PulseMark() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
      <path
        d="M2 12h4l2.2-6 3.6 12L14.5 9l1.7 3H22"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LoginForm({ next, demo, liveDemoCredentials, appName, tagline }: Props) {
  const router = useRouter();
  const [username, setUsername] = useState(demo?.username ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!username.trim() || !password) {
      setError("Enter both your username and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, next }),
        signal: AbortSignal.timeout(15_000),
      });
      const data = (await response.json().catch(() => null)) as
        | { redirectTo?: string; error?: string }
        | null;
      if (!response.ok || !data?.redirectTo) {
        setError(data?.error ?? "Sign-in failed. Check your details and try again.");
        setBusy(false);
        return;
      }
      router.replace(data.redirectTo);
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setBusy(false);
    }
  }

  function useDemoCredentials() {
    if (!demo) return;
    setUsername(demo.username);
    setPassword(demo.password);
    setError(null);
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-8 sm:px-6 lg:pt-14">
      <div className="grid overflow-hidden rounded-[1.6rem] border border-line bg-surface shadow-card lg:grid-cols-[1.05fr_0.95fr]">
        <aside className="relative hidden overflow-hidden bg-brand p-8 text-on-brand lg:flex lg:flex-col xl:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.18]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
              backgroundSize: "22px 22px",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-current/20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-16 h-80 w-80 rounded-full border border-current/15"
          />

          <div className="relative flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-on-brand/15 ring-1 ring-current/20">
              <PulseMark />
            </span>
            <div className="leading-tight">
              <p className="font-display text-xl font-semibold tracking-tight">{appName}</p>
              <p className="text-[11px] text-on-brand/75">{tagline}</p>
            </div>
          </div>

          <div className="relative mt-10 max-w-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-on-brand/70">
              Coordinator desk
            </p>
            <h1 className="mt-2 font-display text-[2rem] font-semibold leading-[1.08] tracking-tight xl:text-[2.4rem]">
              Turn neighbor reports into verified fixes.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-on-brand/80">
              The triage board, dispatch packets, and impact log live behind this door. Public
              reporting and tracking never do.
            </p>
          </div>

          <ul className="relative mt-8 space-y-4">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex gap-3">
                  <span className="mt-0.5 grid h-8 w-8 flex-none place-items-center rounded-lg bg-on-brand/12 ring-1 ring-current/15">
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[13px] font-semibold">{item.title}</p>
                    <p className="text-[11px] leading-relaxed text-on-brand/70">{item.detail}</p>
                  </div>
                </li>
              );
            })}
          </ul>

          <p className="relative mt-auto pt-8 text-[11px] leading-relaxed text-on-brand/65">
            Public reporting stays open. Anyone can submit a ticket, track it, and read the impact
            log without an account.
          </p>
        </aside>

        <div className="p-6 sm:p-8 lg:p-9 xl:p-10">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-brand">
            <LockKeyhole aria-hidden="true" className="h-3.5 w-3.5" />
            Coordinator access
          </div>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight">Sign in</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Use your workspace credentials to open the triage board and operations dashboard.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-username" className="label">
                Username
              </label>
              <input
                id="login-username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  setError(null);
                }}
                className="input mt-1.5"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "login-error" : undefined}
                placeholder="coordinator"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="login-password" className="label">
                  Password
                </label>
                <span className="text-[11px] text-muted">8-hour session</span>
              </div>
              <div className="relative mt-1.5">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError(null);
                  }}
                  className="input pr-14"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "login-error" : undefined}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-1 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-xl text-muted transition-colors hover:text-ink"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Eye aria-hidden="true" className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                id="login-error"
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
              >
                <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 flex-none" />
                <p className="min-w-0 flex-1">{error}</p>
              </div>
            )}

            <button type="submit" disabled={busy} className="btn btn-primary w-full">
              {busy ? (
                <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <LockKeyhole aria-hidden="true" className="h-4 w-4" />
              )}
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>

          {demo && (
            <div className="mt-5 rounded-xl border border-brand/30 bg-brand-soft/60 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-brand">
                {liveDemoCredentials ? "Demo access · live workspace" : "Judge demo access"}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                Username <span className="font-semibold text-ink">{demo.username}</span> · password{" "}
                <span className="font-semibold text-ink">{demo.password}</span>
              </p>
              {liveDemoCredentials && (
                <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-warn/40 bg-warn-soft p-2 text-[11px] leading-relaxed text-warn">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 flex-none" />
                  You are in the live workspace with the default demo credentials. Set
                  CIVICPULSE_AUTH_USER and CIVICPULSE_AUTH_PASSWORD before real use.
                </p>
              )}
              <button
                type="button"
                onClick={useDemoCredentials}
                className={cx(
                  "mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-brand/40 bg-raise px-3 text-xs font-semibold text-brand transition-colors",
                  "hover:border-brand hover:bg-surface",
                )}
              >
                Fill demo credentials
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <p className="mt-5 border-t border-line pt-4 text-[11px] leading-relaxed text-muted">
            Sessions use a signed, HttpOnly cookie and expire after 8 hours. Need to report
            something instead?{" "}
            <Link href="/" className="font-semibold text-brand hover:underline">
              Go to public reporting
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
