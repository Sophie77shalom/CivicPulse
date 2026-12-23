"use client";

import {
  Check,
  ClipboardCopy,
  FileText,
  LoaderCircle,
  RefreshCw,
  Scale,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { DispatchPacket } from "@/lib/dispatch/packet";
import type { ReportView } from "@/lib/domain/types";
import { cx } from "@/lib/utils";

type Props = {
  report: ReportView;
  onClose: () => void;
};

type CopyTarget = "agency" | "volunteer";

export function DispatchDialog({ report, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [packet, setPacket] = useState<DispatchPacket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetch(`/api/reports/${report.id}/dispatch`, {
      method: "POST",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as
          | { packet?: DispatchPacket; error?: string }
          | null;
        if (!response.ok || !data?.packet) {
          throw new Error(data?.error ?? "The dispatch packet did not generate.");
        }
        setPacket(data.packet);
      })
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        setError(caught instanceof Error ? caught.message : "Could not reach the server.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [report.id, attempt]);

  async function copy(target: CopyTarget) {
    if (!packet) return;
    const text = target === "agency" ? packet.agencyBody : packet.volunteerBrief;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(target);
      window.setTimeout(() => setCopied(null), 2500);
    } catch {
      setError("Copy failed. Select the text and copy it manually.");
    }
  }

  const sections: Array<{
    id: CopyTarget;
    title: string;
    hint: string;
    icon: typeof FileText;
    value: string;
  }> = packet
    ? [
        {
          id: "agency",
          title: "Agency / utility ticket",
          hint: "Paste into a municipal portal, email or work-order system.",
          icon: FileText,
          value: packet.agencyBody,
        },
        {
          id: "volunteer",
          title: "Volunteer micro-brief",
          hint: "Three bullets, safety-checked, sized for WhatsApp or Telegram.",
          icon: Users,
          value: packet.volunteerBrief,
        },
      ]
    : [];

  return (
    <dialog
      ref={dialogRef}
      className="max-w-3xl"
      aria-labelledby="dispatch-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="max-h-[88dvh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
              One-click escalation
            </p>
            <h2 id="dispatch-dialog-title" className="mt-1 font-display text-2xl font-semibold">
              Dispatch packet
            </h2>
            <p className="mt-1 text-sm text-muted">
              {report.ref} · {report.title}
            </p>
          </div>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close dialog">
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {loading && (
          <div className="mt-8 flex flex-col items-center gap-2 py-8 text-sm text-muted">
            <LoaderCircle aria-hidden="true" className="h-6 w-6 animate-spin text-brand" />
            Writing the incident brief and volunteer callout…
          </div>
        )}

        {error && !loading && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
          >
            <p className="min-w-0 flex-1">{error}</p>
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              className="btn btn-secondary text-xs"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {packet && !loading && (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
              <span
                className={cx(
                  "count-chip",
                  packet.source === "ai" ? "border-brand/40 text-brand" : "",
                )}
              >
                {packet.source === "ai" ? (
                  <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                ) : (
                  <Scale aria-hidden="true" className="h-3.5 w-3.5" />
                )}
                {packet.source === "ai" ? "AI-written packet" : "Template packet"}
              </span>
              <span className="count-chip">
                <Users aria-hidden="true" className="h-3.5 w-3.5" />
                {packet.neighbors} reporting
              </span>
              <span className="count-chip">{packet.categoryLabel}</span>
              <span className="count-chip">{packet.zoneLabel}</span>
            </div>

            <div className="mt-4 space-y-4">
              {sections.map((section) => {
                const Icon = section.icon;
                return (
                  <section key={section.id} aria-labelledby={`dispatch-${section.id}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        id={`dispatch-${section.id}`}
                        className="flex items-center gap-1.5 text-sm font-semibold"
                      >
                        <Icon aria-hidden="true" className="h-4 w-4 text-brand" />
                        {section.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => void copy(section.id)}
                        className="btn btn-secondary ml-auto text-xs"
                      >
                        {copied === section.id ? (
                          <Check aria-hidden="true" className="h-3.5 w-3.5 text-ok" />
                        ) : (
                          <ClipboardCopy aria-hidden="true" className="h-3.5 w-3.5" />
                        )}
                        {copied === section.id ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">{section.hint}</p>
                    <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-paper/70 p-3 font-sans text-xs leading-relaxed">
                      {section.value}
                    </pre>
                  </section>
                );
              })}
            </div>

            <p className="mt-4 text-[11px] leading-relaxed text-muted">
              Generated from this ticket only. Aggregated neighbor count, urgency rationale and photo
              evidence travel with both outputs.
            </p>
          </>
        )}
      </div>
    </dialog>
  );
}
