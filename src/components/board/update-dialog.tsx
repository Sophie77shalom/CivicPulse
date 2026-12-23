"use client";

import { LoaderCircle, Send, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ReportView } from "@/lib/domain/types";

type Props = {
  report: ReportView;
  actor: string;
  onClose: () => void;
  onSaved: (report: ReportView) => void;
};

export function UpdateDialog({ report, actor, onClose, onSaved }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const frame = requestAnimationFrame(() => noteRef.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      if (dialog.open) dialog.close();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = note.trim();
    if (clean.length < 10) {
      setError("Add at least 10 characters so neighbors know what changed.");
      noteRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "update", actor, note: clean }),
        signal: AbortSignal.timeout(10_000),
      });
      const data = (await response.json().catch(() => null)) as
        | { report?: ReportView; error?: string }
        | null;
      if (!response.ok || !data?.report) {
        setError(data?.error ?? "The update did not save. Try again.");
        return;
      }
      onSaved(data.report);
    } catch {
      setError("Could not reach the server. Your update is still here — try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="update-dialog-title"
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
              Keep neighbors informed
            </p>
            <h2 id="update-dialog-title" className="mt-1 font-display text-2xl font-semibold">
              Post public update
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

        <label htmlFor="public-update-note" className="label mt-5">
          Update <span className="font-normal text-muted">(required)</span>
        </label>
        <p className="hint mt-0.5">
          Shown on the public tracker and ticket history. Say what is happening or when the crew
          returns.
        </p>
        <textarea
          id="public-update-note"
          ref={noteRef}
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            setError(null);
          }}
          rows={4}
          maxLength={280}
          className="input mt-2"
          placeholder="e.g. Crew is on site now; the water point should be back by 4pm."
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "public-update-error" : undefined}
        />
        <p className="mt-1 text-right text-xs text-muted tnum" aria-hidden="true">
          {note.length}/280
        </p>

        {error && (
          <p id="public-update-error" role="alert" className="field-error">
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
              <Send aria-hidden="true" className="h-4 w-4" />
            )}
            {busy ? "Sending…" : "Send update"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
