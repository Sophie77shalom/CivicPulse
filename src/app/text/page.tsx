import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ClipboardList,
  MapPinOff,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { SmsComposer } from "@/components/sms/sms-composer";
import { InboundBridge } from "@/components/sms/inbound-bridge";
import { theme } from "@/lib/theme/client";

export const metadata: Metadata = {
  title: "Report by text",
  description: "Send a one-line SMS report and let the civic triage engine route it.",
};

const POINTS = [
  {
    icon: Sparkles,
    title: "No app, no data plan",
    body: "A single text is enough. Keywords route it to the right category and zone before a coordinator sees it.",
  },
  {
    icon: WifiOff,
    title: "Works on the weakest phone",
    body: "Plain text at 280 characters. The same ticket then gets the board, SLA clock and public tracker.",
  },
  {
    icon: ClipboardList,
    title: "One source of truth",
    body: "SMS and web reports land in the same triage service, so duplicates merge and the impact log stays honest.",
  },
];

export default function TextPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-20 pt-7 sm:px-6 lg:pt-10">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <section>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">
            Low-bandwidth intake
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            Report by text
          </h1>
          <p className="mt-2 max-w-xl text-[0.95rem] leading-relaxed text-muted">
            Not everyone can fill a form. The SMS simulator shows how a one-line message becomes a
            tracked ticket using the same {theme.app.name} triage engine.
          </p>

          <div className="mt-6 space-y-6">
            <InboundBridge />
            <div>
              <h2 className="font-display text-lg font-semibold">Phone-side SMS simulator</h2>
              <p className="mb-3 mt-0.5 text-xs text-muted">
                See the message a resident sends and the ticket it becomes.
              </p>
              <SmsComposer />
            </div>
          </div>
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24">
          {POINTS.map((point) => {
            const Icon = point.icon;
            return (
              <div key={point.title} className="card p-4">
                <h2 className="flex items-center gap-2 font-display text-base font-semibold">
                  <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-brand-soft text-brand">
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  {point.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{point.body}</p>
              </div>
            );
          })}

          <div className="rounded-2xl border border-dashed border-line p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-muted">
              <MapPinOff aria-hidden="true" className="h-3.5 w-3.5" />
              Already texted?
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Reply with your ticket reference, or open the tracker to see its status and resolution
              proof.
            </p>
            <Link
              href="/track"
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              Track a ticket
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
