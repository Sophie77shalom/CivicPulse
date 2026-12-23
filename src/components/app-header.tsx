"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  LineChart,
  Megaphone,
  Search,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  isReadAloudEnabled,
  setReadAloudPreference,
  speakText,
  stopSpeaking,
} from "@/lib/client/speech";
import { ModeSwitch } from "@/components/mode-switch";
import type { AppMode } from "@/lib/mode";
import { theme } from "@/lib/theme/client";
import { cx } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Report", icon: Megaphone },
  { href: "/board", label: "Triage", icon: ClipboardList },
  { href: "/impact", label: "Impact", icon: LineChart },
  { href: "/digest", label: "Digest", icon: CalendarDays },
  { href: "/track", label: "Track", icon: Search },
] as const;

function PulseMark() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
      <path
        d="M2 12h4l2.2-6 3.6 12L14.5 9l1.7 3H22"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AppHeader({ mode }: { mode: AppMode }) {
  const pathname = usePathname();
  const [readAloud, setReadAloud] = useState(false);

  useEffect(() => {
    setReadAloud(isReadAloudEnabled());
  }, []);

  const toggleReadAloud = () => {
    const next = !readAloud;
    setReadAloud(next);
    setReadAloudPreference(next);
    if (next) {
      speakText("Read aloud is on. Use listen buttons on any card to hear its report.");
    } else {
      stopSpeaking();
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
        <Link
          href="/"
          className="flex flex-none items-center gap-2 rounded-xl py-1"
          aria-label={`${theme.app.name} home`}
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-on-brand shadow-sm">
            <PulseMark />
          </span>
          <span className="hidden leading-tight sm:block">
            <span className="block font-display text-lg font-semibold tracking-tight">
              {theme.app.name}
            </span>
            <span className="hidden text-[11px] text-muted md:block">{theme.app.subtitle}</span>
          </span>
        </Link>

        <nav
          aria-label="Public views"
          title="Public views · coordinator tools need sign-in"
          className="ml-1 flex items-center gap-0.5 rounded-full border border-line bg-surface p-0.5 sm:ml-3"
        >
          {TABS.map((tab) => {
            const active =
              tab.href === "/" ? pathname === "/" : pathname?.startsWith(tab.href) ?? false;
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-2.5 text-sm font-semibold transition-colors sm:px-3.5",
                  active
                    ? "bg-brand text-on-brand shadow-sm"
                    : "text-muted hover:bg-raise hover:text-ink",
                )}
              >
                <Icon aria-hidden="true" className="h-4 w-4" />
                <span className="sr-only sm:not-sr-only">{tab.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ModeSwitch mode={mode} className="hidden lg:flex" />
          <Link
            href="/dashboard"
            className="icon-btn"
            aria-label="Coordinator dashboard"
            title="Coordinator dashboard (sign-in required)"
          >
            <LayoutDashboard aria-hidden="true" className="h-5 w-5" />
          </Link>
          <button
            type="button"
            onClick={toggleReadAloud}
            aria-pressed={readAloud}
            aria-label={readAloud ? "Turn off read aloud mode" : "Turn on read aloud mode"}
            title="Read aloud mode"
            className="icon-btn"
          >
            {readAloud ? (
              <Volume2 aria-hidden="true" className="h-5 w-5" />
            ) : (
              <VolumeX aria-hidden="true" className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
