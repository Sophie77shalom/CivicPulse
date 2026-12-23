import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api/errors";
import { toReportView } from "@/lib/domain/types";
import { getActiveReportService } from "@/lib/reports/active";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body: unknown = await request.json().catch(() => null);
    const result = await (await getActiveReportService()).verify(id, body);
    return NextResponse.json(
      {
        report: toReportView(result.report),
        fixedCount: result.fixedCount,
        stillCount: result.stillCount,
        changed: result.changed,
        flagged: result.flagged,
      },
      { headers: noStore },
    );
  } catch (error) {
    return apiError(error);
  }
}
