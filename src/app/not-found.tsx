import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPinOff } from "lucide-react";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-16 text-center sm:px-6">
      <MapPinOff aria-hidden="true" className="mx-auto h-10 w-10 text-brand" />
      <h1 className="mt-3 font-display text-3xl font-semibold">This page is not on the map</h1>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
        The link may be old or mistyped. The reporter and the triage board are one tap away.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link href="/" className="btn btn-primary text-sm">
          Report an issue
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
        <Link href="/board" className="btn btn-secondary text-sm">
          Open the triage board
        </Link>
      </div>
    </div>
  );
}
