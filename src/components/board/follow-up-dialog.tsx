"use client";

import { CalendarClock, CalendarX2, LoaderCircle, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { addDays, dateKey } from "@/lib/domain/follow-up";
import type { ReportView } from "@/lib/domain/types";
import { cx } from "@/lib/utils";

type Props = {
  report: ReportView;
  actor: string;
  onClose: () => void;
  onSaved: (report: ReportView) => void;
};

export function FollowUpDialog({ report, actor, onClose, onSaved }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const today = dateKey(new Date());
  const [date, setDate] = useState(
    report.followUpOn && report.followUpOn >= today ? report.followUpOn : "",
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      if (dialog.open) dialog.close();
    };
  }, []);

  async function save(followUpOn: string | null) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "set_follow_up", actor, followUpOn }),
        signal: AbortSignal.timeout(10_000),
      });
      const data = (await response.json().catch(() => null)) as
        | { report?: ReportView; error?: string }
        | null;
      if (!response.ok || !data?.report) {
        setError(data?.error ?? "The follow-up did not save. Try again.");
        return;
      }
      onSaved(data.report);
    } catch {
      setError("Could not reach the server. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!date) {
      setError("Pick a date for the follow-up.");
      inputRef.current?.focus();
      return;
    }
    void save(date);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="follow-up-dialog-title"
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
              Keep the promise
            </p>
            <h2
              id="follow-up-dialog-title"
              className="mt-1 font-display text-2xl font-semibold"
            >
              Schedule a follow-up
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

        <p className="mt-4 rounded-xl border border-info/30 bg-info-soft p-3 text-xs leading-relaxed text-ink">
          The promised date appears on the public tracker and in the dashboard follow-up queue, so
          neighbors can hold the team to it.
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Quick dates">
          {[
            { label: "Today", days: 0 },
            { label: "Tomorrow", days: 1 },
            { label: "In 3 days", days: 3 },
            { label: "Next week", days: 7 },
          ].map((option) => {
            const value = addDays(new Date(), option.days);
            return (
              <button
                key={option.label}
                type="button"
                onClick={() => {
                  setDate(value);
                  setError(null);
                }}
                className={cx(
                  "inline-flex min-h-9 items-center rounded-full border px-2.5 text-xs font-semibold transition-colors",
                  date === value
                    ? "border-brand/50 bg-brand-soft text-brand"
                    : "border-line bg-raise text-muted hover:border-brand/40 hover:text-ink",
                )}
                aria-pressed={date === value}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <label htmlFor="follow-up-date" className="label mt-4">
          Follow-up date
        </label>
        <input
          id="follow-up-date"
          ref={inputRef}
          type="date"
          value={date}
          min={today}
          onChange={(event) => {
            setDate(event.target.value);
            setError(null);
          }}
          className="input mt-2"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "follow-up-error" : "follow-up-hint"}
        />
        <p id="follow-up-hint" className="hint mt-0.5">
          Today or later, in the team&apos;s calendar. Resolving the ticket clears the date.
        </p>

        {report.followUpOn && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper/60 p-3 text-xs">
            <CalendarClock aria-hidden="true" className="h-4 w-4 shrink-0 text-muted" />
            <span className="min-w-0 flex-1">
              Currently promised for{" "}
              <span className="font-semibold text-ink">{report.followUpOn}</span>
              {report.followUpOn < today && <span className="font-semibold text-danger"> · overdue</span>}
            </span>
            <button
              type="button"
              onClick={() => void save(null)}
              disabled={busy}
              className="btn btn-ghost min-h-9 text-xs"
            >
              <CalendarX2 aria-hidden="true" className="h-3.5 w-3.5" />
              Clear follow-up
            </button>
          </div>
        )}

        {error && (
          <p id="follow-up-error" role="alert" className="field-error">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-ghost">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="btn btn-primary">
            {busy ? (
              <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <CalendarClock aria-hidden="true" className="h-4 w-4" />
            )}
            {busy ? "Saving…" : "Save promise"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
