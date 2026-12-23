"use client";

import { CheckCircle2, LoaderCircle, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { PhotoField } from "@/components/reporter/photo-field";
import type { CompressedPhoto } from "@/lib/client/image-compression";
import type { ReportView } from "@/lib/domain/types";

type Props = {
  report: ReportView;
  actor: string;
  onClose: () => void;
  onResolved: (report: ReportView) => void;
};

export function ResolveDialog({ report, actor, onClose, onResolved }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const [note, setNote] = useState("");
  const [afterPhoto, setAfterPhoto] = useState<CompressedPhoto | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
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
      setError("Add at least 10 characters so the impact log shows what actually changed.");
      noteRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "resolve",
          actor,
          note: clean,
          afterPhotoDataUrl: afterPhoto?.dataUrl ?? null,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const data = (await response.json().catch(() => null)) as
        | { report?: ReportView; error?: string }
        | null;
      if (!response.ok || !data?.report) {
        setError(data?.error ?? "The resolution did not save. Try again.");
        return;
      }
      onResolved(data.report);
    } catch {
      setError("Could not reach the server. Your note is still here — try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="resolve-dialog-title"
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
              Close the loop
            </p>
            <h2 id="resolve-dialog-title" className="mt-1 font-display text-2xl font-semibold">
              Resolve report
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

        <label htmlFor="resolution-note" className="label mt-5">
          Resolution note <span className="font-normal text-muted">(required)</span>
        </label>
        <p className="hint mt-0.5">
          What changed on the ground? This is published in the public impact log.
        </p>
        <textarea
          id="resolution-note"
          ref={noteRef}
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            setError(null);
          }}
          rows={4}
          maxLength={500}
          className="input mt-2"
          placeholder="e.g. Cleared the culvert with the volunteer crew; drainage restored and the path reopened."
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "resolution-error" : undefined}
        />
        <p className="mt-1 text-right text-xs text-muted tnum" aria-hidden="true">
          {note.length}/500
        </p>

        {error && (
          <p id="resolution-error" role="alert" className="field-error">
            {error}
          </p>
        )}

        <div className="mt-4">
          <PhotoField
            value={afterPhoto}
            onChange={(photo) => {
              setAfterPhoto(photo);
              setPhotoError(null);
            }}
            error={photoError}
            onError={setPhotoError}
            label="After photo"
            buttonLabel="Add proof photo"
            hint="Optional proof of the fix. Resized on-device and shown with the resolution note."
            altText="Preview of the after photo"
          />
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-ghost">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="btn btn-primary">
            {busy ? (
              <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
            )}
            {busy ? "Saving…" : "Mark resolved"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
