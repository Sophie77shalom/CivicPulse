"use client";

import {
  CheckCircle2,
  CalendarClock,
  Download,
  History,
  ImageOff,
  Inbox,
  RefreshCw,
  Search,
  ShieldCheck,
  TriangleAlert,
  UserCheck,
  X,
  AlarmClock,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SessionStatus } from "@/components/auth/session-status";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { AssignDialog } from "@/components/board/assign-dialog";
import { DispatchDialog } from "@/components/board/dispatch-dialog";
import { FollowUpDialog } from "@/components/board/follow-up-dialog";
import { PatternBanner } from "@/components/board/pattern-banner";
import { PriorityDialog } from "@/components/board/priority-dialog";
import { ReportCard } from "@/components/board/report-card";
import { ResolveDialog } from "@/components/board/resolve-dialog";
import { UpdateDialog } from "@/components/board/update-dialog";
import { ZoneMap } from "@/components/board/zone-map";
import { dateKey } from "@/lib/domain/follow-up";
import { sortForBoard } from "@/lib/domain/priority";
import { isOverdue } from "@/lib/domain/sla";
import { relativeTime } from "@/lib/domain/time";
import type { ReportView } from "@/lib/domain/types";
import { findPatterns } from "@/lib/insights/patterns";
import { findRecurrences } from "@/lib/insights/recurrence";
import { categories, theme, zones } from "@/lib/theme/client";
import { cx } from "@/lib/utils";

type StatusFilter = "active" | "open" | "in_progress" | "resolved" | "all";
type SortOrder = "priority" | "newest";

const LITE_KEY = "civicpulse.liteMode.v1";
const LIVE_ERROR = "Live updates paused — showing the last known board. Check your connection.";

function payloadSizeKb(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length / 1024;
}

const STATUS_TABS: Array<{ id: StatusFilter; label: string }> = [
  { id: "active", label: "Active" },
  { id: "open", label: "Open" },
  { id: "in_progress", label: "In progress" },
  { id: "resolved", label: "Resolved" },
  { id: "all", label: "All" },
];

export function BoardClient({
  initialReports,
  coordinatorName,
  sessionExpiresAt,
}: {
  initialReports: ReportView[];
  coordinatorName: string;
  sessionExpiresAt: string;
}) {
  const [reports, setReports] = useState<ReportView[]>(initialReports);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [zone, setZone] = useState("all");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortOrder>("priority");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [mineOnly, setMineOnly] = useState(false);
  const [followUpOnly, setFollowUpOnly] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resolveTarget, setResolveTarget] = useState<ReportView | null>(null);
  const [assignTarget, setAssignTarget] = useState<ReportView | null>(null);
  const [followUpTarget, setFollowUpTarget] = useState<ReportView | null>(null);
  const [dispatchTarget, setDispatchTarget] = useState<ReportView | null>(null);
  const [updateTarget, setUpdateTarget] = useState<ReportView | null>(null);
  const [priorityTarget, setPriorityTarget] = useState<ReportView | null>(null);
  const [liteMode, setLiteMode] = useState(false);
  const [payloadKb, setPayloadKb] = useState(() => payloadSizeKb(initialReports));
  const refreshingRef = useRef(false);

  const actor = coordinatorName.trim() || "Coordinator";

  useEffect(() => {
    try {
      setLiteMode(window.localStorage.getItem(LITE_KEY) === "1");
    } catch {
      /* ignore storage access failures */
    }
    setLastUpdated(new Date());
    const ticker = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(ticker);
  }, []);

  const toggleLite = () => {
    setLiteMode((previous) => {
      const next = !previous;
      try {
        window.localStorage.setItem(LITE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const refresh = useCallback(async (manual = false) => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    if (manual) setRefreshing(true);
    try {
      const response = await fetch("/api/reports", {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`Refresh failed with ${response.status}`);
      const raw = await response.text();
      const data = JSON.parse(raw) as { reports: ReportView[] };
      setReports(data.reports);
      setPayloadKb(new TextEncoder().encode(raw).length / 1024);
      setLastUpdated(new Date());
      setError(null);
    } catch {
      setError(LIVE_ERROR);
    } finally {
      refreshingRef.current = false;
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 15_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 7000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const counts = useMemo<Record<StatusFilter, number>>(() => {
    const result: Record<StatusFilter, number> = {
      active: 0,
      open: 0,
      in_progress: 0,
      resolved: 0,
      all: reports.length,
    };
    for (const report of reports) {
      if (report.status === "open") {
        result.open += 1;
        result.active += 1;
      } else if (report.status === "in_progress") {
        result.in_progress += 1;
        result.active += 1;
      } else if (report.status === "resolved") {
        result.resolved += 1;
      }
    }
    return result;
  }, [reports]);

  const criticalOpen = useMemo(
    () => reports.filter((report) => report.urgency === "critical" && report.status !== "resolved").length,
    [reports],
  );

  const patterns = useMemo(
    () => findPatterns(reports, theme, new Date(now)),
    [reports, now],
  );

  const recurrences = useMemo(() => findRecurrences(reports), [reports]);

  const overdueCount = useMemo(
    () =>
      reports.filter((report) =>
        isOverdue(
          report,
          theme.urgency[report.urgency].responseMinutes,
          new Date(now),
        ),
      ).length,
    [reports, now],
  );

  const mineCount = useMemo(
    () =>
      reports.filter(
        (report) =>
          report.assignee === coordinatorName && report.status !== "resolved",
      ).length,
    [reports, coordinatorName],
  );

  const todayKey = dateKey(new Date(now));

  const dueFollowUpCount = useMemo(
    () =>
      reports.filter(
        (report) =>
          report.followUpOn !== null &&
          report.followUpOn <= todayKey &&
          report.status !== "resolved" &&
          report.status !== "merged",
      ).length,
    [reports, todayKey],
  );

  const toggleOverdue = () => {
    setOverdueOnly((previous) => {
      if (!previous) {
        setStatusFilter("active");
        setFollowUpOnly(false);
      }
      return !previous;
    });
  };

  const toggleMine = () => {
    setMineOnly((previous) => {
      if (!previous) {
        setStatusFilter("active");
        setOverdueOnly(false);
        setFollowUpOnly(false);
      }
      return !previous;
    });
  };

  const toggleFollowUp = () => {
    setFollowUpOnly((previous) => {
      if (!previous) {
        setStatusFilter("active");
        setOverdueOnly(false);
        setMineOnly(false);
      }
      return !previous;
    });
  };

  const visibleReports = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const current = new Date(now);
    const filtered = reports.filter((report) => {
      if (statusFilter === "active" && report.status === "resolved") return false;
      if (
        statusFilter !== "active" &&
        statusFilter !== "all" &&
        report.status !== statusFilter
      ) {
        return false;
      }
      if (overdueOnly) {
        if (!isOverdue(report, theme.urgency[report.urgency].responseMinutes, current)) {
          return false;
        }
      }
      if (mineOnly && report.assignee !== coordinatorName) return false;
      if (followUpOnly && (!report.followUpOn || report.followUpOn > todayKey)) return false;
      if (zone !== "all" && report.zoneId !== zone) return false;
      if (category !== "all" && report.categoryId !== category) return false;
      if (needle) {
        const haystack =
          `${report.title} ${report.rawText} ${report.ref} ${report.landmark ?? ""}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });

    if (sort === "newest") {
      return filtered
        .slice()
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return sortForBoard(filtered);
  }, [
    reports,
    statusFilter,
    zone,
    category,
    query,
    sort,
    overdueOnly,
    mineOnly,
    followUpOnly,
    todayKey,
    coordinatorName,
    now,
  ]);

  async function patchReport(id: string, body: unknown): Promise<ReportView> {
    const response = await fetch(`/api/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await response.json().catch(() => null)) as
      | { report?: ReportView; error?: string }
      | null;
    if (!response.ok || !data?.report) {
      throw new Error(data?.error ?? "The update did not go through.");
    }
    return data.report;
  }

  async function handleClaim(report: ReportView) {
    if (busyId) return;
    setBusyId(report.id);
    setError(null);
    try {
      const updated = await patchReport(report.id, { type: "claim", actor });
      setReports((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
      setToast(`Claimed ${report.ref} — moved to in progress.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not claim that ticket.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReopen(report: ReportView) {
    if (busyId) return;
    setBusyId(report.id);
    setError(null);
    try {
      const updated = await patchReport(report.id, { type: "reopen", actor });
      setReports((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
      setToast(`Reopened ${report.ref} — it is back in the open queue.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not reopen that ticket.");
    } finally {
      setBusyId(null);
    }
  }

  function handleResolved(updated: ReportView) {
    setReports((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
    setResolveTarget(null);
    setToast(`Resolved ${updated.ref} — the note is now in the impact log.`);
  }

  function handleAssigned(updated: ReportView) {
    setReports((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
    setAssignTarget(null);
    setToast(`${updated.ref} is assigned to ${updated.assignee}`);
  }

  function handleFollowUpSaved(updated: ReportView) {
    setReports((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
    setFollowUpTarget(null);
    setToast(
      updated.followUpOn
        ? `Follow-up for ${updated.ref} promised for ${updated.followUpOn}.`
        : `Follow-up cleared on ${updated.ref}.`,
    );
  }

  function handleUpdated(updated: ReportView) {
    setReports((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
    setUpdateTarget(null);
    setToast(`Posted a public update on ${updated.ref} — it is live on the tracker.`);
  }

  function handlePrioritySaved(updated: ReportView) {
    setReports((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
    setPriorityTarget(null);
    setToast(
      `Priority for ${updated.ref} is now ${theme.urgency[updated.urgency].label.toLowerCase()}.`,
    );
  }

  function resetFilters() {
    setStatusFilter("active");
    setZone("all");
    setCategory("all");
    setQuery("");
    setSort("priority");
    setOverdueOnly(false);
    setMineOnly(false);
    setFollowUpOnly(false);
  }

  function showPattern(targetZone: string, targetCategory: string) {
    setStatusFilter("active");
    setOverdueOnly(false);
    setMineOnly(false);
    setFollowUpOnly(false);
    setZone(targetZone);
    setCategory(targetCategory);
    setQuery("");
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-7 sm:px-6 lg:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
            Coordinator workspace
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">Triage board</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Ranked by urgency × neighbors reporting. Claim a ticket, fix it on the ground, and log
            the proof.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <span className="count-chip border-urgent-critical/40 text-urgent-critical">
              <TriangleAlert aria-hidden="true" className="h-3.5 w-3.5" />
              {criticalOpen} critical open
            </span>
            <span className="count-chip">{counts.open} open</span>
            <span className="count-chip">{counts.in_progress} in progress</span>
            <span className="count-chip">{counts.resolved} resolved</span>
            <button
              type="button"
              onClick={toggleOverdue}
              aria-pressed={overdueOnly}
              title="Show only open tickets past their first-response target"
              className={cx(
                "count-chip min-h-12 cursor-pointer transition-colors",
                overdueOnly
                  ? "border-danger/50 bg-danger-soft text-danger"
                  : "hover:border-danger/40 hover:text-danger",
              )}
            >
              <AlarmClock aria-hidden="true" className="h-3.5 w-3.5" />
              {overdueCount} overdue
            </button>
            <button
              type="button"
              onClick={toggleMine}
              aria-pressed={mineOnly}
              title={`Show only tickets assigned to ${coordinatorName}`}
              className={cx(
                "count-chip min-h-12 cursor-pointer transition-colors",
                mineOnly
                  ? "border-brand/50 bg-brand-soft text-brand"
                  : "hover:border-brand/40 hover:text-ink",
              )}
            >
              <UserCheck aria-hidden="true" className="h-3.5 w-3.5" />
              {mineCount} mine
            </button>
            <button
              type="button"
              onClick={toggleFollowUp}
              aria-pressed={followUpOnly}
              title="Show only open tickets whose promised follow-up date is today or overdue"
              className={cx(
                "count-chip min-h-12 cursor-pointer transition-colors",
                followUpOnly
                  ? "border-warn/50 bg-warn-soft text-warn"
                  : "hover:border-warn/40 hover:text-warn",
              )}
            >
              <CalendarClock aria-hidden="true" className="h-3.5 w-3.5" />
              {dueFollowUpCount} follow-ups due
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-ok" aria-hidden="true" />
            Live board
            {lastUpdated && (
              <span className="hidden sm:inline">
                · {relativeTime(lastUpdated.toISOString(), new Date(now))}
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={toggleLite}
            aria-pressed={liteMode}
            title="Hide photo thumbnails to save data"
            className={cx(
              "count-chip min-h-12 transition-colors",
              liteMode
                ? "border-brand/50 bg-brand-soft text-brand"
                : "hover:border-brand/40 hover:text-ink",
            )}
          >
            <ImageOff aria-hidden="true" className="h-3.5 w-3.5" />
            Lite mode
          </button>
          <a
            href="/api/export"
            download
            className="count-chip min-h-12 transition-colors hover:border-brand/40 hover:text-ink"
            title="Download every ticket as a spreadsheet-friendly CSV"
          >
            <Download aria-hidden="true" className="h-3.5 w-3.5" />
            Export CSV
          </a>
          <Link
            href="/activity"
            className="count-chip min-h-12 transition-colors hover:border-brand/40 hover:text-ink"
            title="Open the coordinator audit trail"
          >
            <History aria-hidden="true" className="h-3.5 w-3.5" />
            Activity log
          </Link>
          <button
            type="button"
            onClick={() => void refresh(true)}
            disabled={refreshing}
            className="icon-btn"
            aria-label="Refresh the triage board"
            title="Refresh now"
          >
            <RefreshCw
              aria-hidden="true"
              className={cx("h-5 w-5", refreshing && "animate-spin")}
            />
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
        >
          <TriangleAlert aria-hidden="true" className="h-4 w-4 flex-none" />
          <p className="min-w-0 flex-1">{error}</p>
          <button
            type="button"
            onClick={() => void refresh(true)}
            className="btn btn-secondary text-xs"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={() => setError(null)}
            className="icon-btn h-10 w-10"
            aria-label="Dismiss error"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mt-4">
        <ZoneMap
          reports={reports}
          selectedZone={zone}
          onSelect={(next) => {
            setZone(next);
            if (next !== "all" && statusFilter === "resolved") setStatusFilter("active");
          }}
        />
      </div>

      <PatternBanner alerts={patterns} onShow={showPattern} />

      <div className="mt-4 space-y-3 rounded-card border border-line bg-surface p-3 shadow-card sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
              <ShieldCheck aria-hidden="true" className="h-4 w-4 text-brand" />
              Signed in as
            </span>
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">
              {coordinatorName}
            </span>
            <span className="text-[11px] text-muted">Actions are recorded under this name.</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SessionStatus expiresAt={sessionExpiresAt} />
            <Link
              href="/dashboard"
              className="count-chip min-h-10 transition-colors hover:border-brand/40 hover:text-ink"
            >
              Dashboard
            </Link>
            <SignOutButton className="count-chip min-h-10 cursor-pointer transition-colors hover:border-danger/40 hover:text-danger" />
          </div>
        </div>

        <div
          role="group"
          aria-label="Filter by status"
          className="flex gap-1 overflow-x-auto pb-1"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                aria-pressed={active}
                className={cx(
                  "inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors",
                  active
                    ? "border-brand bg-brand text-on-brand"
                    : "border-line bg-raise text-muted hover:border-brand/40 hover:text-ink",
                )}
              >
                {tab.label}
                <span
                  className={cx(
                    "tnum rounded-full px-1.5 py-0.5 text-[11px] font-bold",
                    active ? "bg-black/15" : "bg-paper",
                  )}
                >
                  {counts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.6fr_auto]">
          <div>
            <label htmlFor="filter-zone" className="sr-only">
              Filter by zone
            </label>
            <select
              id="filter-zone"
              value={zone}
              onChange={(event) => setZone(event.target.value)}
              className="input text-sm"
            >
              <option value="all">All zones</option>
              {zones.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-category" className="sr-only">
              Filter by category
            </label>
            <select
              id="filter-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="input text-sm"
            >
              <option value="all">All categories</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="relative">
            <label htmlFor="filter-search" className="sr-only">
              Search tickets
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            />
            <input
              id="filter-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search title, note, or ref"
              className="input pl-9 text-sm"
            />
          </div>
          <div
            role="group"
            aria-label="Sort order"
            className="flex items-center gap-0.5 justify-self-start rounded-full border border-line bg-raise p-0.5 sm:col-span-2 sm:justify-self-end lg:col-span-1"
          >
            {(
              [
                { id: "priority", label: "Priority" },
                { id: "newest", label: "Newest" },
              ] as Array<{ id: SortOrder; label: string }>
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={sort === option.id}
                onClick={() => setSort(option.id)}
                className={cx(
                  "min-h-11 rounded-full px-3 text-xs font-semibold transition-colors",
                  sort === option.id ? "bg-ink text-paper" : "text-muted hover:text-ink",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <p role="status">
          {visibleReports.length} {visibleReports.length === 1 ? "ticket" : "tickets"} in view
        </p>
        <p>
          Sorted by {sort === "priority" ? "urgency × neighbors" : "newest first"} · updates every
          15s
        </p>
      </div>

      {visibleReports.length === 0 ? (
        <div className="card mt-3 p-10 text-center">
          <Inbox aria-hidden="true" className="mx-auto h-10 w-10 text-faint" />
          <h2 className="mt-3 font-display text-xl font-semibold">Nothing matches this view</h2>
          <p className="mt-1 text-sm text-muted">
            Try another zone or status, or clear the filters to see the whole board.
          </p>
          <button type="button" onClick={resetFilters} className="btn btn-secondary mt-4 text-sm">
            Clear filters
          </button>
        </div>
      ) : (
        <div className="mt-3 grid gap-3 xl:grid-cols-2">
          {visibleReports.map((report, index) => (
            <ReportCard
              key={report.id}
              report={report}
              now={now}
              index={index}
              busy={busyId === report.id}
              lite={liteMode}
              recurrence={recurrences.get(report.id)}
              onClaim={(item) => void handleClaim(item)}
              onAssign={setAssignTarget}
              onFollowUp={setFollowUpTarget}
              onResolve={setResolveTarget}
              onReopen={(item) => void handleReopen(item)}
              onDispatch={setDispatchTarget}
              onUpdate={setUpdateTarget}
              onPriority={setPriorityTarget}
            />
          ))}
        </div>
      )}

      <div className="mt-4 inline-flex flex-wrap items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-[11px] text-muted">
        <span className="live-dot h-1.5 w-1.5 rounded-full bg-ok" aria-hidden="true" />
        Payload {payloadKb.toFixed(1)} KB · offline-ready ·{" "}
        {liteMode ? "photo thumbnails hidden" : "photos load lazily on scroll"}
      </div>

      {resolveTarget && (
        <ResolveDialog
          report={resolveTarget}
          actor={actor}
          onClose={() => setResolveTarget(null)}
          onResolved={handleResolved}
        />
      )}

      {assignTarget && (
        <AssignDialog
          key={assignTarget.id}
          report={assignTarget}
          actor={actor}
          onClose={() => setAssignTarget(null)}
          onSaved={handleAssigned}
        />
      )}

      {followUpTarget && (
        <FollowUpDialog
          key={followUpTarget.id}
          report={followUpTarget}
          actor={actor}
          onClose={() => setFollowUpTarget(null)}
          onSaved={handleFollowUpSaved}
        />
      )}

      {dispatchTarget && (
        <DispatchDialog
          key={dispatchTarget.id}
          report={dispatchTarget}
          onClose={() => setDispatchTarget(null)}
        />
      )}

      {updateTarget && (
        <UpdateDialog
          key={updateTarget.id}
          report={updateTarget}
          actor={actor}
          onClose={() => setUpdateTarget(null)}
          onSaved={handleUpdated}
        />
      )}

      {priorityTarget && (
        <PriorityDialog
          key={priorityTarget.id}
          report={priorityTarget}
          actor={actor}
          onClose={() => setPriorityTarget(null)}
          onSaved={handlePrioritySaved}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-start gap-2 rounded-xl border border-ok/40 bg-ok-soft px-4 py-3 text-sm shadow-xl"
        >
          <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 flex-none text-ok" />
          <p className="flex-1">{toast}</p>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded-lg p-1 text-muted hover:text-ink"
            aria-label="Dismiss notification"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
