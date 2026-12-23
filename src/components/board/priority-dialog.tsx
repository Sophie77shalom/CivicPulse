"use client";

import { Gauge, LoaderCircle, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Urgency } from "@/lib/domain/constants";
import type { ReportView } from "@/lib/domain/types";
import { theme } from "@/lib/theme/client";
import { cx } from "@/lib/utils";

const ORDER: Urgency[] = ["critical", "high", "medium", "low"];

const ACTIVE_CLASS: Record<Urgency, string> = {
  critical: "border-urgent-critical bg-urgent-critical/10 text-ink",
  high: "border-urgent-high bg-urgent-high/10 text-ink",
  medium: "border-urgent-medium bg-urgent-medium/10 text-ink",
  low: "border-urgent-low bg-urgent-low/10 text-ink",
};

type Props = {
  report: ReportView;
  actor: string;
  onClose: () => void;
  onSaved: (report: ReportView) => void;
};

export function PriorityDialog({ report, actor, onClose, onSaved }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const [urgency, setUrgency] = useState<Urgency>(report.urgency);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const frame = requestAnimationFrame(() => reasonRef.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      if (dialog.open) dialog.close();
    };
  }, []);

  const unchanged = urgency === report.urgency;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = reason.trim();
    if (clean.length < 10) {
      setError("Explain the change in at least 10 characters so the audit trail makes sense.");
      reasonRef.current?.focus();
      return;
    }
    if (unchanged) {
      setError("Pick a different urgency level to record a change.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "set_urgency", actor, urgency, reason: clean }),
        signal: AbortSignal.timeout(10_000),
      });
      const data = (await response.json().catch(() => null)) as
        | { report?: ReportView; error?: string }
        | null;
      if (!response.ok || !data?.report) {
        setError(data?.error ?? "The priority change did not save. Try again.");
        return;
      }
      onSaved(data.report);
    } catch {
      setError("Could not reach the server. Your reason is still here — try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="priority-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !busy) onClose();
      }}
    >
      <form onSubmit={handleSubmit} className="max-h-[85dvh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
              Human override
            </p>
            <h2 id="priority-dialog-title" className="mt-1 font-display text-2xl font-semibold">
              Change priority
            </h2>
            <p className="mt-1 text-sm text-muted">
              {report.ref} · {report.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="icon-btn"
            aria-label="Close dialog"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <fieldset className="mt-5">
          <legend className="label">New urgency</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {ORDER.map((level) => {
              const definition = theme.urgency[level];
              const active = urgency === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => {
                    setUrgency(level);
                    setError(null);
                  }}
                  aria-pressed={active}
                  className={cx(
                    "min-h-12 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                    active
                      ? `${ACTIVE_CLASS[level]} font-semibold`
                      : "border-line bg-raise text-muted hover:border-brand/40 hover:text-ink",
                  )}
                >
                  <span className="block font-semibold">{definition.label}</span>
                  <span className="block text-[11px] leading-snug">{definition.responseTarget}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <label htmlFor="priority-reason" className="label mt-4">
          Why? <span className="font-normal text-muted">(required)</span>
        </label>
        <p className="hint mt-0.5">
          This replaces the triage rationale and is saved in the public ticket history.
        </p>
        <textarea
          id="priority-reason"
          ref={reasonRef}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setError(null);
          }}
          rows={3}
          maxLength={280}
          className="input mt-2"
          placeholder="e.g. Live wire confirmed arcing near the bus shelter; escalation to critical."
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "priority-error" : undefined}
        />
        <p className="mt-1 text-right text-xs text-muted tnum" aria-hidden="true">
          {reason.length}/280
        </p>

        {error && (
          <p id="priority-error" role="alert" className="field-error">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-ghost">
            Cancel
          </button>
          <button type="submit" disabled={busy || unchanged} className="btn btn-primary">
            {busy ? (
              <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <Gauge aria-hidden="true" className="h-4 w-4" />
            )}
            {busy ? "Saving…" : "Save priority"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
