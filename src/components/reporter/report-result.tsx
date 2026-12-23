"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  Volume2,
  WifiOff,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NeighborsChip, TriageSourceNote, UrgencyBadge } from "@/components/badges";
import type { ReportView, TriageResult } from "@/lib/domain/types";
import { speechSupported, speakText } from "@/lib/client/speech";
import { categoryLabel, theme, zoneLabel } from "@/lib/theme/client";
import { cx } from "@/lib/utils";

export type ReporterOutcome =
  | { kind: "success"; report: ReportView; merged: boolean; outcome: TriageResult }
  | { kind: "offline"; count: number; synced: boolean };

type Props = {
  outcome: ReporterOutcome;
  syncing: boolean;
  onDismiss: () => void;
  onAnother: () => void;
  onSync: () => void;
};

export function ReportResult({ outcome, syncing, onDismiss, onAnother, onSync }: Props) {
  const [voiceReady, setVoiceReady] = useState(false);

  useEffect(() => {
    setVoiceReady(speechSupported());
  }, []);

  if (outcome.kind === "offline") {
    if (outcome.synced) {
      return (
        <section
          aria-live="polite"
          className="rise card border-brand/40 bg-brand-soft/60 p-4 sm:p-5"
        >
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-brand text-on-brand">
              <CheckCircle2 aria-hidden="true" className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wide text-brand">Back online</p>
              <h2 className="mt-1 font-display text-xl font-semibold">
                Saved report synced to the board
              </h2>
              <p className="mt-1 text-sm text-muted">
                {outcome.count === 1
                  ? "The report you saved while offline is now with the coordinators."
                  : `All ${outcome.count} reports you saved while offline are now with the coordinators.`}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              className="icon-btn h-10 w-10"
              aria-label="Dismiss"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/board" className="btn btn-primary text-sm">
              Open triage board
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <button type="button" onClick={onAnother} className="btn btn-ghost text-sm">
              Report another issue
            </button>
          </div>
        </section>
      );
    }

    return (
      <section
        aria-live="polite"
        className="rise card border-warn/40 bg-warn-soft p-4 sm:p-5"
      >
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-raise text-warn">
            <WifiOff aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-warn">Saved on this device</p>
            <h2 className="mt-1 font-display text-xl font-semibold">Report queued — it will sync</h2>
            <p className="mt-1 text-sm text-muted">
              {outcome.count} {outcome.count === 1 ? "report is" : "reports are"} waiting in this
              browser. Keep this tab or come back later; syncing starts automatically when the
              connection is back.
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="icon-btn h-10 w-10"
            aria-label="Dismiss"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onSync}
            disabled={syncing || outcome.count === 0}
            className="btn btn-secondary text-sm"
          >
            <RefreshCw aria-hidden="true" className={cx("h-4 w-4", syncing && "animate-spin")} />
            {syncing ? "Syncing…" : "Try sync now"}
          </button>
          <button type="button" onClick={onAnother} className="btn btn-ghost text-sm">
            Report another issue
          </button>
        </div>
      </section>
    );
  }

  const { report, merged, outcome: triage } = outcome;
  const spoken = `${report.title}. ${theme.urgency[report.urgency].label} urgency. ${triage.rationale}${
    merged ? ` ${report.reportCount} neighbors reported this.` : ""
  }`;

  return (
    <section
      aria-live="polite"
      className="rise card border-brand/40 bg-brand-soft/60 p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-brand text-on-brand">
          <CheckCircle2 aria-hidden="true" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wide text-brand">
            {merged ? "Joined an existing report" : "Report logged"}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            Ticket {report.ref} · {zoneLabel(report.zoneId)} · {categoryLabel(report.categoryId)}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="icon-btn h-10 w-10"
          aria-label="Dismiss result"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <UrgencyBadge urgency={report.urgency} />
        {report.reportCount > 1 && <NeighborsChip count={report.reportCount} />}
      </div>

      <h2 className="mt-3 font-display text-2xl font-semibold leading-tight">{report.title}</h2>
      <p className="mt-1.5 text-sm text-muted">{triage.rationale}</p>

      {merged ? (
        <p className="mt-3 rounded-xl border border-line bg-raise/70 px-3 py-2 text-sm">
          Your report was grouped into this ticket, so the board stays clean. Coordinators now see{" "}
          <strong>{report.reportCount} neighbors reporting</strong> this issue.
        </p>
      ) : (
        <p className="mt-3 text-sm text-muted">
          First report on this ticket. Coordinators will see it ranked by urgency and can respond
          from the triage board.
        </p>
      )}

      <div className="mt-2">
        <TriageSourceNote source={report.triageSource} />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/track?ref=${report.ref}`} className="btn btn-primary text-sm">
          Track this ticket
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
        <Link href="/board" className="btn btn-secondary text-sm">
          Triage board
        </Link>
        {voiceReady && (
          <button type="button" onClick={() => speakText(spoken)} className="btn btn-secondary text-sm">
            <Volume2 aria-hidden="true" className="h-4 w-4" />
            Listen
          </button>
        )}
        <button type="button" onClick={onAnother} className="btn btn-ghost text-sm">
          Report another issue
        </button>
      </div>
    </section>
  );
}
