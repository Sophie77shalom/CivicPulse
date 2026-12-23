import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { ModeSwitch } from "@/components/mode-switch";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { modeMeta } from "@/lib/mode";
import { getActiveMode } from "@/lib/mode/server";
import { theme } from "@/lib/theme/client";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${theme.app.name} — ${theme.app.subtitle}`,
    template: `%s · ${theme.app.name}`,
  },
  description: theme.app.tagline,
  applicationName: theme.app.name,
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f2e9" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1210" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const mode = await getActiveMode();
  const meta = modeMeta(mode);

  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <AppHeader mode={mode} />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer className="mt-12 border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-1.5 px-4 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>
              <span className="font-semibold text-ink">{theme.app.name}</span> ·{" "}
              {theme.app.tagline}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/zones" className="font-semibold text-brand hover:underline">
                Zone report cards
              </Link>
              <span aria-hidden="true">·</span>
              <span>{meta.footer}</span>
              <ModeSwitch mode={mode} />
            </div>
          </div>
        </footer>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
