"use client";

import { usePathname } from "next/navigation";
import { FlaskConical, Radio } from "lucide-react";
import { MODES, modeMeta, type AppMode } from "@/lib/mode";
import { cx } from "@/lib/utils";

const ICONS = { demo: FlaskConical, live: Radio } as const;

export function ModeSwitch({ mode, className }: { mode: AppMode; className?: string }) {
  const pathname = usePathname() ?? "/";

  return (
    <form
      action="/api/mode"
      method="post"
      aria-label="Workspace mode"
      title="Switch between the seeded demo workspace and live reports"
      className={cx(
        "flex items-center gap-0.5 rounded-full border border-line bg-surface p-0.5",
        className,
      )}
    >
      <input type="hidden" name="next" value={pathname} />
      {MODES.map((value) => {
        const meta = modeMeta(value);
        const Icon = ICONS[value];
        const active = value === mode;
        return (
          <button
            key={value}
            type="submit"
            name="mode"
            value={value}
            aria-pressed={active}
            title={`Switch to the ${meta.heading.toLowerCase()}`}
            className={cx(
              "inline-flex h-10 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold uppercase tracking-wide transition-colors",
              active
                ? "bg-brand text-on-brand shadow-sm"
                : "text-muted hover:bg-raise hover:text-ink",
            )}
          >
            <Icon aria-hidden="true" className="h-3.5 w-3.5" />
            {meta.label}
          </button>
        );
      })}
    </form>
  );
}
