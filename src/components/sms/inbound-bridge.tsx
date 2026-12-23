"use client";

import { ArrowRight, CheckCircle2, LoaderCircle, MessageCircle, Webhook } from "lucide-react";
import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import type { ReportView } from "@/lib/domain/types";
import { cx } from "@/lib/utils";

type Channel = "whatsapp" | "sms";

type BridgeResponse = {
  reply?: string;
  ref?: string;
  merged?: boolean;
  report?: ReportView;
  error?: string;
};

const EXAMPLE =
  "Hey admin, water pipe burst outside the Northgate clinic since morning, flooding the gate";

export function InboundBridge() {
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [reply, setReply] = useState<BridgeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const messageId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const text = message.trim();
    if (text.length < 10) {
      setError("Add at least 10 characters, like a real text message.");
      return;
    }
    setSending(true);
    setError(null);
    setReply(null);
    try {
      const response = await fetch("/api/webhooks/inbound-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, from: "+254700000000", channel }),
        signal: AbortSignal.timeout(15_000),
      });
      const data = (await response.json().catch(() => null)) as BridgeResponse | null;
      if (!response.ok || !data?.reply) {
        setError(data?.error ?? "The webhook did not return a receipt.");
        return;
      }
      setReply(data);
    } catch {
      setError("Could not reach the webhook. Try again in a moment.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="card overflow-hidden" aria-labelledby="inbound-heading">
      <div className="border-b border-line bg-surface/70 px-4 py-3">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand">
          <Webhook aria-hidden="true" className="h-3.5 w-3.5" />
          Inbound gateway simulator
        </p>
        <h2 id="inbound-heading" className="mt-0.5 font-display text-lg font-semibold">
          Simulate a WhatsApp or SMS webhook
        </h2>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">
          Same endpoint Twilio, Africa&apos;s Talking or the WhatsApp Cloud API would call. No app,
          no form, no account.
        </p>
      </div>

      <div className="grid gap-4 p-4 sm:grid-cols-2">
        <form onSubmit={handleSubmit}>
          <div className="flex items-center gap-2">
            <label htmlFor={`${messageId}-channel`} className="text-xs font-semibold">
              Channel
            </label>
            <select
              id={`${messageId}-channel`}
              value={channel}
              onChange={(event) => setChannel(event.target.value as Channel)}
              className="input w-auto px-2 py-1.5 text-xs"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="sms">SMS</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setMessage(EXAMPLE);
                setError(null);
              }}
              className="ml-auto rounded-full border border-line bg-raise px-2.5 py-1 text-[11px] font-medium text-muted hover:text-ink"
            >
              Use example
            </button>
          </div>
          <label htmlFor={messageId} className="sr-only">
            Incoming message text
          </label>
          <textarea
            id={messageId}
            value={message}
            onChange={(event) => {
              setMessage(event.target.value.slice(0, 280));
              setError(null);
            }}
            rows={4}
            maxLength={280}
            className="input mt-2 text-sm"
            placeholder={EXAMPLE}
            aria-invalid={Boolean(error)}
          />
          <div className="mt-1 flex items-center justify-between text-[11px] text-muted">
            <span className="tnum">{message.length}/280</span>
            <span>POST /api/webhooks/inbound-message</span>
          </div>
          <button type="submit" disabled={sending} className="btn btn-primary mt-2 w-full text-sm">
            {sending ? (
              <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <MessageCircle aria-hidden="true" className="h-4 w-4" />
            )}
            {sending ? "Sending through the gateway…" : "Simulate inbound message"}
          </button>
          {error && (
            <p role="alert" className="field-error">
              {error}
            </p>
          )}
        </form>

        <div className="flex flex-col">
          <p className="text-xs font-semibold">Auto-reply receipt</p>
          <div
            className={cx(
              "mt-2 flex-1 rounded-2xl rounded-tl-md border p-3 text-sm",
              reply ? "border-brand/40 bg-brand-soft/60" : "border-dashed border-line bg-paper/50",
            )}
            aria-live="polite"
          >
            {reply ? (
              <>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-brand">
                  <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                  Message delivered
                </p>
                <p className="mt-1.5 leading-relaxed">{reply.reply}</p>
                <p className="mt-2 text-[11px] text-muted">
                  {reply.merged ? "Merged into an open ticket." : "New ticket created."} Reply TRACK{" "}
                  {reply.ref} to hear the status again.
                </p>
                <Link
                  href={`/track?ref=${reply.ref}`}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                >
                  Open the public tracker
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : (
              <p className="text-xs leading-relaxed text-muted">
                Send a message and the gateway will route it, dedupe it, create the ticket and
                return a tracking code — exactly the reply a resident receives.
              </p>
            )}
          </div>
          <details className="mt-2 text-[11px] text-muted">
            <summary className="cursor-pointer font-semibold text-brand">
              Point a real provider here
            </summary>
            <p className="mt-1 leading-relaxed">
              Set the Twilio &ldquo;A message comes in&rdquo; webhook, Africa&apos;s Talking callback,
              or WhatsApp Cloud API webhook to this URL. Send <code>Body</code>/<code>From</code>{" "}
              form fields or JSON <code>{"{ text, from, channel }"}</code>. Add{" "}
              <code>?format=twiml</code> for a TwiML reply.
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}
