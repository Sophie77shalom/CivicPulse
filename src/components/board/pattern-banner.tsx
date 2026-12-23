"use client";

import { ArrowRight, Radar, TriangleAlert } from "lucide-react";
import type { PatternAlert } from "@/lib/insights/patterns";
import { UrgencyBadge } from "@/components/badges";

type Props = {
  alerts: PatternAlert[];
  onShow: (zoneId: string, categoryId: string) => void;
};

export function PatternBanner({ alerts, onShow }: Props) {
  if (alerts.length === 0) return null;

  return (
    <section
      aria-label="Systemic pattern alerts"
      className="mt-4 overflow-hidden rounded-card border border-warn/40 bg-warn-soft/70"
    >
      <div className="flex items-start gap-3 border-b border-warn/25 px-4 py-3">
        <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-raise text-warn">
          <Radar aria-hidden="true" className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-warn">
            <TriangleAlert aria-hidden="true" className="h-3.5 w-3.5" />
            Systemic pattern detected
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Clusters of open tickets in the same zone and category. Batch the response instead of
            dispatching one at a time.
          </p>
        </div>
      </div>
      <ul className="divide-y divide-warn/20">
        {alerts.slice(0, 3).map((alert) => (
          <li key={alert.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                {alert.headline}
                <UrgencyBadge urgency={alert.urgency} />
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                {alert.refs.join(", ")} · {alert.recommendation}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onShow(alert.zoneId, alert.categoryId)}
              className="btn btn-secondary min-h-12 text-xs"
            >
              Show these tickets
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
