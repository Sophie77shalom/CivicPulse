"use client";

import {
  CheckCircle2,
  Gauge,
  Inbox,
  ListChecks,
  MessageSquare,
  Search,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { ActivityEntry, ActivityKind } from "@/lib/audit/activity";
import { relativeTime } from "@/lib/domain/time";
import { theme } from "@/lib/theme/client";
import { cx } from "@/lib/utils";

type Filter = "all" | ActivityKind;

const KIND_META: Record<
  ActivityKind,
  { label: string; icon: LucideIcon; tone: string }
> = {
  intake: {
    label: "Intake",
    icon: Inbox,
    tone: "border-brand/30 bg-brand-soft/60 text-brand",
  },
  response: {
    label: "Response",
    icon: MessageSquare,
    tone: "border-info/30 bg-info-soft text-info",
  },
  resolution: {
    label: "Resolution",
    icon: CheckCircle2,
    tone: "border-ok/35 bg-ok-soft text-ok",
  },
  priority: {
    label: "Priority",
    icon: Gauge,
    tone: "border-warn/40 bg-warn-soft text-warn",
  },
  community: {
    label: "Neighbors",
    icon: Users,
    tone: "border-accent/40 bg-accent-soft text-accent",
  },
};

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All events" },
  { id: "intake", label: "Intake" },
  { id: "response", label: "Responses" },
  { id: "resolution", label: "Resolutions" },
  { id: "priority", label: "Priority" },
  { id: "community", label: "Neighbors" },
];

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

function dayLabel(key: string, now: Date): string {
  const today = dayKey(now.toISOString());
  if (key === today) return "Today";
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000).toISOString());
  if (key === yesterday) return "Yesterday";
  return new Date(`${key}T00:00:00.000Z`).toLocaleDateString(theme.app.locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function ActivityFeed({ entries }: { entries: ActivityEntry[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const ticker = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(ticker);
  }, []);

  const counts = useMemo(() => {
    const result: Record<Filter, number> = {
      all: entries.length,
      intake: 0,
      response: 0,
      resolution: 0,
      priority: 0,
      community: 0,
    };
    for (const entry of entries) result[entry.kind] += 1;
    return result;
  }, [entries]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filter !== "all" && entry.kind !== filter) return false;
      if (!needle) return true;
      const haystack =
        `${entry.ref} ${entry.title} ${entry.actor ?? ""} ${entry.note ?? ""} ${entry.type}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [entries, filter, query]);

  const groups = useMemo(() => {
    const map = new Map<string, ActivityEntry[]>();
    for (const entry of filtered) {
      const key = dayKey(entry.at);
      const list = map.get(key);
      if (list) list.push(entry);
      else map.set(key, [entry]);
    }
    return [...map.entries()];
  }, [filtered]);

  return (
    <div className="mt-4 space-y-3">
      <div className="space-y-3 rounded-card border border-line bg-surface p-3 shadow-card sm:p-4">
        <div
          role="group"
          aria-label="Filter activity by event type"
          className="flex gap-1 overflow-x-auto pb-1"
        >
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                aria-pressed={active}
                className={cx(
                  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3 text-sm font-semibold transition-colors",
                  active
                    ? "border-brand bg-brand text-on-brand"
                    : "border-line bg-raise text-muted hover:border-brand/40 hover:text-ink",
                )}
              >
                {item.id === "all" && <ListChecks aria-hidden="true" className="h-3.5 w-3.5" />}
                {item.label}
                <span
                  className={cx(
                    "tnum rounded-full px-1.5 py-0.5 text-[11px] font-bold",
                    active ? "bg-black/15" : "bg-paper",
                  )}
                >
                  {counts[item.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <label htmlFor="activity-search" className="sr-only">
            Search activity by ticket, person, or note
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          />
          <input
            id="activity-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search ref, coordinator, or note"
            className="input pl-9 text-sm"
          />
        </div>
      </div>

      <p role="status" className="text-xs text-muted">
        {filtered.length} of {entries.length} events
        {filter !== "all" ? ` · ${FILTERS.find((item) => item.id === filter)?.label}` : ""}
        {query.trim() ? ` · matching “${query.trim()}”` : ""}
      </p>

      {filtered.length === 0 ? (
        <div className="card p-10 text-center">
          <Search aria-hidden="true" className="mx-auto h-10 w-10 text-faint" />
          <h2 className="mt-3 font-display text-xl font-semibold">No events match</h2>
          <p className="mt-1 text-sm text-muted">
            Clear the search or pick another event type.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter("all");
              setQuery("");
            }}
            className="btn btn-secondary mt-4 text-sm"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map(([day, dayEntries]) => (
            <section key={day} aria-label={dayLabel(day, now)}>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                {dayLabel(day, now)}
              </h2>
              <ol className="mt-2 space-y-2">
                {dayEntries.map((entry) => {
                  const meta = KIND_META[entry.kind];
                  const Icon = meta.icon;
                  return (
                    <li
                      key={entry.id}
                      className="rounded-xl border border-line bg-surface p-3 shadow-card"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cx(
                            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                            meta.tone,
                          )}
                        >
                          <Icon aria-hidden="true" className="h-3 w-3" />
                          {meta.label}
                        </span>
                        <span className="text-[11px] font-semibold text-muted">{entry.ref}</span>
                        <span className="text-[11px] text-muted">
                          · {entry.actor ?? "System"}
                        </span>
                        <time
                          dateTime={entry.at}
                          className="ml-auto text-[11px] text-muted"
                          title={new Date(entry.at).toLocaleString(theme.app.locale)}
                        >
                          {relativeTime(entry.at, now)}
                        </time>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold leading-snug">
                        <Link
                          href={`/track?ref=${entry.ref}`}
                          className="transition-colors hover:text-brand hover:underline"
                        >
                          {entry.title}
                        </Link>
                      </p>
                      {entry.note && (
                        <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                          {entry.note}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
