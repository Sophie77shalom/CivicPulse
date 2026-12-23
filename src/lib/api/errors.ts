import { NextResponse } from "next/server";
import { ReportError } from "@/lib/reports/service";

function asReportError(error: unknown): ReportError | null {
  if (error instanceof ReportError) return error;
  // Bundlers can duplicate the module, so fall back to the error's shape.
  if (
    error instanceof Error &&
    error.name === "ReportError" &&
    typeof (error as ReportError).status === "number"
  ) {
    return error as ReportError;
  }
  return null;
}

export function apiError(error: unknown): NextResponse {
  const reportError = asReportError(error);
  if (reportError) {
    return NextResponse.json(
      { error: reportError.message, fieldErrors: reportError.fieldErrors ?? {} },
      { status: reportError.status },
    );
  }
  console.error("[civicpulse] Unhandled API error:", error);
  return NextResponse.json(
    { error: "Something went wrong on our side. Please try again." },
    { status: 500 },
  );
}

export const noStore = { "Cache-Control": "no-store" } as const;

export function tooManyRequests(retryAfterSeconds: number): NextResponse {
  const seconds = Math.max(1, Math.ceil(retryAfterSeconds));
  const minutes = Math.ceil(seconds / 60);
  return NextResponse.json(
    {
      error: `Too many submissions from this network. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      retryAfterSeconds: seconds,
    },
    { status: 429, headers: { ...noStore, "Retry-After": String(seconds) } },
  );
}
