"use client";

import Link from "next/link";
import { ArrowUpRight, MapPinned, X } from "lucide-react";
import type { ReportView } from "@/lib/domain/types";
import { zones } from "@/lib/theme/client";

type Props = {
  reports: ReportView[];
  selectedZone: string;
  onSelect: (zoneId: string) => void;
};

const WIDTH = 600;
const PAD = 4;
const GAP = 12;
const CELL_H = 92;

function fit(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

export function ZoneMap({ reports, selectedZone, onSelect }: Props) {
  const active = reports.filter(
    (report) => report.status === "open" || report.status === "in_progress",
  );
  const selectedMeta = zones.find((zone) => zone.id === selectedZone) ?? null;
  const columns = zones.length <= 4 ? 2 : 3;
  const rows = Math.ceil(zones.length / columns);
  const cellW = (WIDTH - PAD * 2 - GAP * (columns - 1)) / columns;
  const height = PAD * 2 + rows * CELL_H + GAP * (rows - 1);

  return (
    <section aria-label="Live zone schematic" className="card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          <MapPinned aria-hidden="true" className="h-4 w-4 text-brand" />
          Live zone schematic
        </h2>
        <p className="text-[11px] text-muted">Inline SVG · no map tiles · tap a zone to filter</p>
        {selectedZone !== "all" && (
          <button
            type="button"
            onClick={() => onSelect("all")}
            className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-full border border-line bg-raise px-2.5 text-[11px] font-semibold text-muted hover:text-ink"
          >
            <X aria-hidden="true" className="h-3 w-3" />
            All zones
          </button>
        )}
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="mt-3 w-full"
        role="group"
        aria-label="Neighborhood zones with live open and critical counts"
      >
        {zones.map((zone, index) => {
          const column = index % columns;
          const row = Math.floor(index / columns);
          const x = PAD + column * (cellW + GAP);
          const y = PAD + row * (CELL_H + GAP);
          const zoneReports = active.filter((report) => report.zoneId === zone.id);
          const critical = zoneReports.filter((report) => report.urgency === "critical").length;
          const selected = selectedZone === zone.id;
          const [shortName, ...rest] = zone.label.split("·");
          const detail = rest.join("·").trim() || zone.hint;

          return (
            <g
              key={zone.id}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={`${zone.label}: ${zoneReports.length} active, ${critical} critical`}
              className="zone-cell cursor-pointer outline-none"
              onClick={() => onSelect(selected ? "all" : zone.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(selected ? "all" : zone.id);
                }
              }}
            >
              <title>{`${zone.label} — ${zoneReports.length} active, ${critical} critical`}</title>
              <rect
                x={x}
                y={y}
                width={cellW}
                height={CELL_H}
                rx={13}
                fill={selected ? "var(--color-brand-soft)" : "var(--color-raise)"}
                stroke={selected ? "var(--color-brand)" : "var(--color-line)"}
                strokeWidth={selected ? 2 : 1}
              />
              <text
                x={x + 14}
                y={y + 28}
                fontSize={15}
                fontWeight={700}
                fill="currentColor"
                className={selected ? "text-brand" : "text-ink"}
              >
                {fit(shortName.trim(), 20)}
              </text>
              <text
                x={x + 14}
                y={y + 47}
                fontSize={10.5}
                fill="currentColor"
                className="text-muted"
              >
                {fit(detail, 34)}
              </text>
              <text
                x={x + 14}
                y={y + 74}
                fontSize={12}
                fontWeight={700}
                fill="currentColor"
                className={zoneReports.length === 0 ? "text-faint" : "text-ink"}
              >
                {zoneReports.length === 0
                  ? "Clear"
                  : `${zoneReports.length} active · ${critical} critical`}
              </text>
              {critical > 0 && (
                <g>
                  <circle cx={x + cellW - 20} cy={y + 20} r={8} fill="var(--color-urgent-critical)" className="map-pulse" />
                  <text
                    x={x + cellW - 20}
                    y={y + 24}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={700}
                    fill="#ffffff"
                  >
                    {critical}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted">
        <p>
          {active.length} active tickets across {zones.length} zones · updated with the board.
        </p>
        {selectedMeta && (
          <Link
            href={`/zones/${selectedMeta.id}`}
            className="ml-auto inline-flex items-center gap-1 font-semibold text-brand hover:underline"
          >
            Public card: {selectedMeta.label.split("·")[0].trim()}
            <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
          </Link>
        )}
      </div>
    </section>
  );
}
