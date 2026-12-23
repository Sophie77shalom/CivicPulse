"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  LoaderCircle,
  MessageSquare,
  Send,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { UrgencyBadge } from "@/components/badges";
import { autoSpeak } from "@/lib/client/speech";
import type { ReportView, TriageResult } from "@/lib/domain/types";
import { categories, theme, zones } from "@/lib/theme/client";
import { inferRouting } from "@/lib/triage/infer";
import { cx } from "@/lib/utils";

type SmsReply = {
  report: ReportView;
  merged: boolean;
  outcome: TriageResult;
  receipt?: string;
};

const EXAMPLES = [
  "water point at northgate is empty, families waiting",
  "big pothole on maple street bike lane near the clinic",
  "ramp at the library north door blocked by rubble",
];

export function SmsComposer() {
  const [message, setMessage] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [zoneTouched, setZoneTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<SmsReply | null>(null);

  const messageId = useId();
  const categorySelectId = useId();
  const zoneSelectId = useId();

  const routing = useMemo(() => inferRouting(message, theme), [message]);

  useEffect(() => {
    if (!categoryTouched) setCategoryId(routing.categoryId ?? "");
    if (!zoneTouched) setZoneId(routing.zoneId ?? "");
  }, [routing.categoryId, routing.zoneId, categoryTouched, zoneTouched]);

  function reset() {
    setMessage("");
    setCategoryTouched(false);
    setZoneTouched(false);
    setError(null);
    setReply(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const text = message.trim();
    if (text.length < 10) {
      setError("Text at least 10 characters so coordinators know what is wrong.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const response = await fetch("/api/sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          categoryId: categoryId || null,
          zoneId: zoneId || null,
        }),
        signal: AbortSignal.timeout(12_000),
      });
      const data = (await response.json().catch(() => null)) as
        | (SmsReply & { error?: string; fieldErrors?: Record<string, string> })
        | null;
      if (!response.ok || !data?.report) {
        setError(
          data?.fieldErrors?.text ??
            data?.error ??
            "That text did not go through. Check the message and try again.",
        );
        return;
      }
      setReply({
        report: data.report,
        merged: data.merged,
        outcome: data.outcome,
        receipt: data.receipt,
      });
      autoSpeak(
        `${data.report.title}. ${theme.urgency[data.report.urgency].label} urgency. Ticket ${data.report.ref}.`,
      );
    } catch {
      setError("Could not reach the SMS gateway. Try again in a moment.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="mx-auto w-full max-w-md rounded-[2rem] border border-line bg-surface p-2 shadow-card">
        <div className="flex items-center justify-between rounded-t-[1.5rem] bg-brand px-4 py-3 text-on-brand">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-black/15">
              <MessageSquare aria-hidden="true" className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold">CivicPulse</p>
              <p className="text-[11px] opacity-80">Community reports · SMS</p>
            </div>
          </div>
          <span className="rounded-full bg-black/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider">
            Demo
          </span>
        </div>

        <div className="space-y-3 px-3 py-4">
          {!reply && (
            <div className="max-w-[85%] rounded-2xl rounded-tl-md border border-line bg-raise px-3 py-2 text-sm text-muted">
              Text us what&apos;s wrong and where. We&apos;ll reply with a ticket code you can track.
            </div>
          )}

          {reply && (
            <>
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-md bg-brand-soft px-3 py-2 text-sm text-ink">
                {message.trim()}
              </div>
              <div className="max-w-[90%] rounded-2xl rounded-tl-md border border-line bg-raise px-3 py-2.5 text-sm">
                <p>
                  Got it — logged as <strong>{reply.report.ref}</strong>.
                </p>
                {reply.receipt ? (
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">{reply.receipt}</p>
                ) : (
                  <p className="mt-1 text-muted">
                    {reply.merged
                      ? `Added to an open ticket with ${reply.report.reportCount} neighbors reporting.`
                      : "A coordinator sees it on the triage board now."}{" "}
                    Reply <span className="font-semibold">TRACK {reply.report.ref}</span> or use the
                    tracker link below.
                  </p>
                )}
              </div>
            </>
          )}

          {!reply && (
            <form onSubmit={handleSubmit} className="pt-1">
              <label htmlFor={messageId} className="sr-only">
                Text message to CivicPulse
              </label>
              <div className="relative">
                <textarea
                  id={messageId}
                  value={message}
                  onChange={(event) => {
                    setMessage(event.target.value.slice(0, 280));
                    setError(null);
                  }}
                  rows={3}
                  maxLength={280}
                  className="input pr-14 text-sm"
                  placeholder="e.g. Water point at northgate is empty, families waiting"
                  aria-invalid={Boolean(error)}
                  aria-describedby={`${messageId}-count${error ? ` ${messageId}-error` : ""}`}
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="icon-btn absolute bottom-2 right-2 h-11 w-11"
                  aria-label="Send text message"
                  title="Send"
                >
                  {sending ? (
                    <LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" />
                  ) : (
                    <Send aria-hidden="true" className="h-5 w-5" />
                  )}
                </button>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted">
                <span id={`${messageId}-count`} className="tnum" aria-hidden="true">
                  {message.length}/280
                </span>
                <span>Sends as one text · demo only</span>
              </div>
              {error && (
                <p id={`${messageId}-error`} role="alert" className="field-error">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 flex-none" />
                  {error}
                </p>
              )}
            </form>
          )}
        </div>
      </div>

      {!reply && (
        <>
          <div className="card p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-brand" />
              Route detected from the message
            </p>
            <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={categorySelectId} className="text-xs font-semibold">
                  Category
                </label>
                <select
                  id={categorySelectId}
                  value={categoryId}
                  onChange={(event) => {
                    setCategoryId(event.target.value);
                    setCategoryTouched(true);
                  }}
                  className="input mt-1 text-sm"
                >
                  <option value="">Auto-route</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={zoneSelectId} className="text-xs font-semibold">
                  Zone
                </label>
                <select
                  id={zoneSelectId}
                  value={zoneId}
                  onChange={(event) => {
                    setZoneId(event.target.value);
                    setZoneTouched(true);
                  }}
                  className="input mt-1 text-sm"
                >
                  <option value="">Auto-route</option>
                  {zones.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-muted">
              <span className="count-chip">
                {routing.categoryMatch
                  ? `Category matched “${routing.categoryMatch}”`
                  : "No category keyword yet"}
              </span>
              <span className="count-chip">
                {routing.zoneMatch
                  ? `Zone matched “${routing.zoneMatch}”`
                  : "No zone keyword yet"}
              </span>
            </div>
            <p className="hint mt-2">
              Keywords live in the theme config. You can override the detected route before sending.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-muted">Try:</span>
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setMessage(example);
                  setCategoryTouched(false);
                  setZoneTouched(false);
                  setError(null);
                }}
                className="rounded-full border border-line bg-raise px-2.5 py-1.5 text-[11px] font-medium text-muted transition-colors hover:border-brand/40 hover:text-ink"
              >
                {example}
              </button>
            ))}
          </div>
        </>
      )}

      {reply && (
        <div role="status" className="card border-brand/40 bg-brand-soft/50 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-on-brand">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-brand">
                {reply.merged ? "Merged into an open ticket" : "Text report logged"}
              </p>
              <p className="text-sm font-semibold">
                Ticket {reply.report.ref} · {reply.report.title}
              </p>
            </div>
            <UrgencyBadge urgency={reply.report.urgency} />
          </div>
          <p className="mt-2 text-sm text-muted">{reply.outcome.rationale}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/track?ref=${reply.report.ref}`} className="btn btn-primary text-sm">
              Track this ticket
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <Link href="/board" className="btn btn-secondary text-sm">
              Triage board
            </Link>
            <button type="button" onClick={reset} className="btn btn-ghost text-sm">
              Text another issue
            </button>
          </div>
        </div>
      )}

      <p className={cx("text-center text-[11px] text-muted", reply && "hidden")}>
        The same triage engine handles web and SMS reports — urgency, duplicates and the board.
      </p>
    </div>
  );
}
