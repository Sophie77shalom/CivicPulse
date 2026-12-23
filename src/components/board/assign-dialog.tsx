"use client";

import { LoaderCircle, UserCheck, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ReportView } from "@/lib/domain/types";
import { theme } from "@/lib/theme/client";

type Props = {
  report: ReportView;
  actor: string;
  onClose: () => void;
  onSaved: (report: ReportView) => void;
};

export function AssignDialog({ report, actor, onClose, onSaved }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const [assignee, setAssignee] = useState(report.assignee ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const frame = requestAnimationFrame(() => selectRef.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      if (dialog.open) dialog.close();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assignee) {
      setError("Choose a team member first.");
      selectRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "assign", actor, assignee }),
        signal: AbortSignal.timeout(10_000),
      });
      const data = (await response.json().catch(() => null)) as
        | { report?: ReportView; error?: string }
        | null;
      if (!response.ok || !data?.report) {
        setError(data?.error ?? "The assignment did not save. Try again.");
        return;
      }
      onSaved(data.report);
    } catch {
      setError("Could not reach the server. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="assign-dialog-title"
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
              Route the work
            </p>
            <h2 id="assign-dialog-title" className="mt-1 font-display text-2xl font-semibold">
              Assign ticket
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

        <label htmlFor="assign-member" className="label mt-5">
          Team member <span className="font-normal text-muted">(required)</span>
        </label>
        <p className="hint mt-0.5">
          Assigning an open ticket moves it to in progress and records the handoff in the public
          history.
        </p>
        <select
          id="assign-member"
          ref={selectRef}
          value={assignee}
          onChange={(event) => {
            setAssignee(event.target.value);
            setError(null);
          }}
          className="input mt-2"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "assign-error" : undefined}
        >
          <option value="">Choose a team member…</option>
          {theme.team.map((member) => (
            <option key={member.name} value={member.name}>
              {member.name} · {member.role}
            </option>
          ))}
        </select>

        {error && (
          <p id="assign-error" role="alert" className="field-error">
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
              <UserCheck aria-hidden="true" className="h-4 w-4" />
            )}
            {busy ? "Assigning…" : "Assign ticket"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
