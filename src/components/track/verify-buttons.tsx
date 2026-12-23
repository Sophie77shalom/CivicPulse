"use client";

import { CircleCheck, LoaderCircle, TriangleAlert, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getVerifierToken } from "@/lib/client/verifier-token";
import { cx } from "@/lib/utils";

type Props = {
  reportId: string;
  ticketRef: string;
  fixedCount: number;
  stillCount: number;
  verified: boolean;
  resolved: boolean;
};

type Verdict = "fixed" | "still";

type VerifyResponse = {
  fixedCount?: number;
  stillCount?: number;
  flagged?: boolean;
  error?: string;
};

function storageKey(reportId: string): string {
  return `civicpulse.verification.${reportId}`;
}

export function VerifyButtons({
  reportId,
  ticketRef,
  fixedCount,
  stillCount,
  verified,
  resolved,
}: Props) {
  const router = useRouter();
  const [counts, setCounts] = useState({ fixedCount, stillCount });
  const [choice, setChoice] = useState<Verdict | null>(null);
  const [busy, setBusy] = useState<Verdict | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey(reportId));
      if (saved === "fixed" || saved === "still") setChoice(saved);
    } catch {
      /* ignore storage failures */
    }
  }, [reportId]);

  async function vote(verdict: Verdict) {
    if (busy) return;
    setBusy(verdict);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`/api/reports/${reportId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verdict, token: getVerifierToken() }),
        signal: AbortSignal.timeout(10_000),
      });
      const data = (await response.json().catch(() => null)) as VerifyResponse | null;
      if (!response.ok) {
        setError(data?.error ?? "That confirmation did not save.");
        return;
      }
      if (typeof data?.fixedCount === "number" && typeof data?.stillCount === "number") {
        setCounts({ fixedCount: data.fixedCount, stillCount: data.stillCount });
      }
      setChoice(verdict);
      try {
        window.localStorage.setItem(storageKey(reportId), verdict);
      } catch {
        /* ignore */
      }
      setMessage(
        data?.flagged
          ? `Three neighbors confirmed the fix on ${ticketRef}. It is now flagged for rapid closure.`
          : verdict === "fixed"
            ? "Thanks — your confirmation was added."
            : "Thanks — this ticket was bumped up the board as still happening.",
      );
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again in a moment.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      aria-labelledby="verify-heading"
      className={cx(
        "mt-4 rounded-xl border p-3.5",
        verified ? "border-ok/40 bg-ok-soft/70" : "border-line bg-paper/60",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 id="verify-heading" className="flex items-center gap-1.5 text-sm font-semibold">
          <Users aria-hidden="true" className="h-4 w-4 text-brand" />
          Neighbor check
        </h3>
        <span className="count-chip">
          <CircleCheck aria-hidden="true" className="h-3.5 w-3.5 text-ok" />
          {counts.fixedCount} fixed
        </span>
        <span className="count-chip">
          <TriangleAlert aria-hidden="true" className="h-3.5 w-3.5 text-warn" />
          {counts.stillCount} still happening
        </span>
      </div>

      <p className="mt-1 text-[11px] leading-relaxed text-muted">
        {verified
          ? "Three neighbors confirmed the fix. Coordinators can close this with a resolution note."
          : resolved
            ? "This ticket is resolved. If it comes back, report it again so the board reopens the issue."
            : "Seen it on the ground? One tap keeps the board honest — three “looks fixed” confirmations flag it for rapid closure."}
      </p>

      {!resolved && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void vote("still")}
            disabled={Boolean(busy)}
            aria-pressed={choice === "still"}
            className={cx(
              "btn min-h-12 flex-1 text-sm sm:flex-none",
              choice === "still" ? "btn-primary" : "btn-secondary",
            )}
          >
            {busy === "still" ? (
              <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <TriangleAlert aria-hidden="true" className="h-4 w-4" />
            )}
            Still happening
          </button>
          <button
            type="button"
            onClick={() => void vote("fixed")}
            disabled={Boolean(busy)}
            aria-pressed={choice === "fixed"}
            className={cx(
              "btn min-h-12 flex-1 text-sm sm:flex-none",
              choice === "fixed" ? "btn-primary" : "btn-secondary",
            )}
          >
            {busy === "fixed" ? (
              <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <CircleCheck aria-hidden="true" className="h-4 w-4" />
            )}
            Looks fixed
          </button>
        </div>
      )}

      {choice && !resolved && (
        <p className="mt-1.5 text-[11px] font-medium text-muted">
          You marked this {choice === "fixed" ? "fixed" : "still happening"} from this browser.
        </p>
      )}
      {message && (
        <p role="status" className="mt-1.5 text-[11px] font-medium text-ok">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-1.5 text-[11px] font-medium text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
