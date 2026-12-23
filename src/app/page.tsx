import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CircleCheck,
  CloudUpload,
  Gauge,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
  WifiOff,
  Wrench,
} from "lucide-react";
import { ReporterForm } from "@/components/reporter/reporter-form";
import { theme } from "@/lib/theme/client";

export const metadata: Metadata = {
  title: "Report an issue",
  description: theme.app.tagline,
};

const STEPS = [
  {
    icon: Sparkles,
    title: "AI cleans up the words",
    body: "Messy notes become a clear action headline with an urgency score and a reason.",
  },
  {
    icon: Users,
    title: "Duplicates are grouped",
    body: "Neighbors reporting the same issue raise one ticket instead of cluttering the board.",
  },
  {
    icon: Gauge,
    title: "Coordinators see the priority",
    body: "The board ranks tickets by urgency multiplied by how many neighbors reported them.",
  },
  {
    icon: CircleCheck,
    title: "The fix is logged publicly",
    body: "Resolution notes, response times and before/after proof land in the impact log.",
  },
];

export default function ReporterPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-20 pt-7 sm:px-6 lg:pt-10">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <section>
          <div className="flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted">
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-brand" />
              No account needed
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted">
              <WifiOff aria-hidden="true" className="h-3.5 w-3.5 text-brand" />
              Works offline
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted">
              <CloudUpload aria-hidden="true" className="h-3.5 w-3.5 text-brand" />
              Saved before AI triage
            </span>
          </div>

          <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            {theme.app.heroTitle}
          </h1>
          <p className="mt-3 max-w-xl text-[0.95rem] leading-relaxed text-muted">
            {theme.app.heroBody}
          </p>

          <div className="mt-6">
            <ReporterForm />
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs">
              <span className="font-semibold">No data plan?</span>
              <span className="text-muted">Send it as a one-line text instead.</span>
              <Link
                href="/text"
                className="ml-auto inline-flex items-center gap-1 font-semibold text-brand hover:underline"
              >
                Try the SMS simulator
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        <aside className="hidden space-y-4 lg:sticky lg:top-24 lg:block">
          <div className="card p-5">
            <h2 className="font-display text-lg font-semibold">What happens next</h2>
            <ol className="mt-3 space-y-4">
              {STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li key={step.title} className="flex gap-3">
                    <span className="relative grid h-9 w-9 flex-none place-items-center rounded-full bg-brand-soft text-brand">
                      <Icon aria-hidden="true" className="h-4 w-4" />
                      <span className="absolute -left-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-ink text-[9px] font-bold text-paper">
                        {index + 1}
                      </span>
                    </span>
                    <div>
                      <p className="text-sm font-semibold leading-snug">{step.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">{step.body}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="mt-4 flex gap-2">
              <Link href="/board" className="btn btn-secondary flex-1 text-sm">
                Triage board
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <Link href="/track" className="btn btn-secondary flex-1 text-sm">
                Track a ticket
              </Link>
            </div>
          </div>

          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Volume2 aria-hidden="true" className="h-4 w-4 text-brand" />
              Built for everyone
            </h2>
            <ul className="mt-3 space-y-2.5 text-xs text-muted">
              <li className="flex gap-2">
                <CircleCheck aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 flex-none text-ok" />
                Read-aloud on every triage card, using the browser&apos;s speech engine.
              </li>
              <li className="flex gap-2">
                <CircleCheck aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 flex-none text-ok" />
                48 px touch targets, AA contrast, and status labels that never rely on color alone.
              </li>
              <li className="flex gap-2">
                <CircleCheck aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 flex-none text-ok" />
                Photos shrink on-device before upload; reports queue locally when offline.
              </li>
            </ul>
            <Link
              href="/impact"
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              See resolved issues in the impact log
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-2xl border border-dashed border-line p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-muted">
              <Wrench aria-hidden="true" className="h-3.5 w-3.5" />
              Theme-ready by design
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Categories, zones, urgency rules, AI prompt context and demo tickets all live in one
              config file. The civic engine behind them does not change.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
