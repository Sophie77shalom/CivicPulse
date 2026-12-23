"use client";

import { CheckCircle2, CloudUpload, RefreshCw, TriangleAlert, WifiOff, X } from "lucide-react";
import type { QueueNotice } from "@/hooks/use-offline-queue";
import { cx } from "@/lib/utils";

type Props = {
  online: boolean;
  pending: number;
  syncing: boolean;
  notice: QueueNotice | null;
  onSync: () => void;
  onDismiss: () => void;
};

const TONES = {
  warn: {
    box: "border-warn/35 bg-warn-soft",
    title: "text-warn",
    Icon: WifiOff,
  },
  info: {
    box: "border-info/30 bg-info-soft",
    title: "text-info",
    Icon: CloudUpload,
  },
  success: {
    box: "border-ok/35 bg-ok-soft",
    title: "text-ok",
    Icon: CheckCircle2,
  },
  error: {
    box: "border-danger/35 bg-danger-soft",
    title: "text-danger",
    Icon: TriangleAlert,
  },
} as const;

export function QueueStatus({ online, pending, syncing, notice, onSync, onDismiss }: Props) {
  const showOffline = !online;
  const showPending = online && pending > 0;
  if (!showOffline && !showPending && !notice) return null;

  return (
    <div className="space-y-2" aria-live="polite">
      {showOffline && (
        <div className={cx("flex items-start gap-3 rounded-xl border p-3", TONES.warn.box)}>
          <WifiOff aria-hidden="true" className={cx("mt-0.5 h-5 w-5 flex-none", TONES.warn.title)} />
          <div className="min-w-0 flex-1">
            <p className={cx("text-sm font-semibold", TONES.warn.title)}>You&apos;re offline</p>
            <p className="mt-0.5 text-xs text-muted">
              Reports are saved on this device and sync automatically when the connection returns.
            </p>
          </div>
        </div>
      )}

      {showPending && (
        <div className={cx("flex flex-wrap items-center gap-3 rounded-xl border p-3", TONES.info.box)}>
          <CloudUpload aria-hidden="true" className={cx("h-5 w-5 flex-none", TONES.info.title)} />
          <div className="min-w-0 flex-1">
            <p className={cx("text-sm font-semibold", TONES.info.title)}>
              {pending} saved {pending === 1 ? "report" : "reports"} waiting
            </p>
            <p className="mt-0.5 text-xs text-muted">
              They&apos;ll send in order as soon as the connection is stable.
            </p>
          </div>
          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            className="btn btn-secondary text-sm"
          >
            <RefreshCw
              aria-hidden="true"
              className={cx("h-4 w-4", syncing && "animate-spin")}
            />
            {syncing ? "Syncing…" : "Sync now"}
          </button>
        </div>
      )}

      {notice && (
        <div
          className={cx(
            "flex items-start gap-3 rounded-xl border p-3",
            TONES[notice.tone].box,
          )}
        >
          {(() => {
            const Icon = TONES[notice.tone].Icon;
            return (
              <Icon
                aria-hidden="true"
                className={cx("mt-0.5 h-5 w-5 flex-none", TONES[notice.tone].title)}
              />
            );
          })()}
          <div className="min-w-0 flex-1">
            <p className={cx("text-sm font-semibold", TONES[notice.tone].title)}>
              {notice.tone === "success"
                ? "Sync complete"
                : notice.tone === "error"
                  ? "Sync paused"
                  : "Saved offline"}
            </p>
            <p className="mt-0.5 text-xs text-muted">{notice.text}</p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="icon-btn h-10 w-10"
            aria-label="Dismiss message"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
