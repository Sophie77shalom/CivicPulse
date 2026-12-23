"use client";

import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-16 text-center sm:px-6">
      <TriangleAlert aria-hidden="true" className="mx-auto h-10 w-10 text-accent" />
      <h1 className="mt-3 font-display text-3xl font-semibold">That screen hit a snag</h1>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
        Nothing you entered was deleted. Try again, or head back to the reporter to send an issue.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={reset} className="btn btn-primary text-sm">
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
          Try again
        </button>
        <Link href="/" className="btn btn-secondary text-sm">
          Report an issue
        </Link>
      </div>
    </div>
  );
}
