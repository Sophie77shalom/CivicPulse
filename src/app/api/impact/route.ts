import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api/errors";
import { getActiveReportService } from "@/lib/reports/active";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const service = await getActiveReportService();
    const impact = await service.impact();
    return NextResponse.json(impact, { headers: noStore });
  } catch (error) {
    return apiError(error);
  }
}
