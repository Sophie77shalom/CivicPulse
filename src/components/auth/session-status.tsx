"use client";

import { Clock3, LoaderCircle, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { cx } from "@/lib/utils";

function remainingLabel(expiresAt: string, now: number): string {
  const minutes = Math.max(0, Math.round((new Date(expiresAt).getTime() - now) / 60_000));
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${hours}h ${rest}m` : `${hours}h`;
  }
  return `${minutes}m`;
}

export function SessionStatus({
  expiresAt,
  className,
}: {
  expiresAt: string;
  className?: string;
}) {
  const [current, setCurrent] = useState(expiresAt);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const ticker = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(ticker);
  }, []);

  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => setMessage(null), 5_000);
    return () => window.clearTimeout(timeout);
  }, [message]);

  async function extend() {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/auth/refresh", {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
      });
      const data = (await response.json().catch(() => null)) as
        | { expiresAt?: string; error?: string }
        | null;
      if (!response.ok || !data?.expiresAt) {
        setMessage(data?.error ?? "Could not extend the session.");
        return;
      }
      setCurrent(data.expiresAt);
      setNow(Date.now());
      setMessage("Session extended for another 8 hours.");
    } catch {
      setMessage("Could not reach the server to extend the session.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span
      className={cx(
        "inline-flex flex-wrap items-center gap-1.5 rounded-full border border-line bg-raise px-2.5 py-1 text-[11px] text-muted",
        className,
      )}
    >
      <Clock3 aria-hidden="true" className="h-3.5 w-3.5" />
      <span>
        Session ends in{" "}
        <span className="tnum font-semibold text-ink">{remainingLabel(current, now)}</span>
      </span>
      <button
        type="button"
        onClick={() => void extend()}
        disabled={busy}
        className="inline-flex min-h-10 items-center gap-1 rounded-full px-2 font-semibold text-brand transition-colors hover:bg-brand-soft disabled:opacity-50"
      >
        {busy ? (
          <LoaderCircle aria-hidden="true" className="h-3 w-3 animate-spin" />
        ) : (
          <RefreshCw aria-hidden="true" className="h-3 w-3" />
        )}
        {busy ? "Extending…" : "Extend"}
      </button>
      <span aria-live="polite" className="sr-only">
        {message ?? ""}
      </span>
      {message && (
        <span className="text-[10px] font-medium text-ok" aria-hidden="true">
          {message}
        </span>
      )}
    </span>
  );
}
