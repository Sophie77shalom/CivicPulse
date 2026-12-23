import { NextResponse } from "next/server";
import { toReportView } from "@/lib/domain/types";
import { apiError, noStore, tooManyRequests } from "@/lib/api/errors";
import { clientKey, intakeLimiter } from "@/lib/api/rate-limit";
import { getActiveReportService } from "@/lib/reports/active";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const service = await getActiveReportService();
    const reports = await service.list();
    return NextResponse.json({ reports: reports.map(toReportView) }, { headers: noStore });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  const gate = intakeLimiter.take(clientKey(request));
  if (!gate.allowed) return tooManyRequests(gate.retryAfterSeconds);

  try {
    const body: unknown = await request.json().catch(() => null);
    const service = await getActiveReportService();
    const result = await service.submit(body);
    return NextResponse.json(
      {
        report: toReportView(result.report),
        merged: result.merged,
        outcome: result.outcome,
        ref: result.report.ref,
      },
      { status: 201, headers: noStore },
    );
  } catch (error) {
    return apiError(error);
  }
}
