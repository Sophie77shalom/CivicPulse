import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ClipboardList, History, LayoutDashboard } from "lucide-react";
import { ActivityFeed } from "@/components/activity/activity-feed";
import { buildActivityFeed } from "@/lib/audit/activity";
import { requirePageSession } from "@/lib/auth/server";
import { getActiveReportService } from "@/lib/reports/active";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Activity log",
  description: "Every coordinator action, priority change, and neighbor confirmation in one audit trail.",
};

export default async function ActivityPage() {
  const session = await requirePageSession("/activity");
  const service = await getActiveReportService();
  const reports = await service.list();
  const entries = buildActivityFeed(reports, { limit: 400 });

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-24 pt-7 sm:px-6 lg:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand">
            <History aria-hidden="true" className="h-3.5 w-3.5" />
            Audit trail
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">Activity log</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Every intake, claim, public update, priority override, resolution, and neighbor
            confirmation — newest first and signed in as {session.name}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/board" className="btn btn-secondary text-sm">
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Triage board
          </Link>
          <Link href="/dashboard" className="btn btn-secondary text-sm">
            <LayoutDashboard aria-hidden="true" className="h-4 w-4" />
            Dashboard
          </Link>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="count-chip">
          <ClipboardList aria-hidden="true" className="h-3.5 w-3.5 text-brand" />
          Derived from live ticket timelines
        </span>
        <span className="count-chip">Merged tickets excluded</span>
        <Link href="/track" className="count-chip transition-colors hover:border-brand/40 hover:text-ink">
          Open the public tracker
        </Link>
      </div>

      <ActivityFeed entries={entries} />

      <p className="mt-5 text-[11px] leading-relaxed text-muted">
        The audit trail is read-only and computed from each ticket&apos;s history, so it can never
        drift from the public record.
      </p>
    </div>
  );
}
