import { NextResponse } from "next/server";
import { apiError } from "@/lib/api/errors";
import { reportsToCsv } from "@/lib/export/csv";
import { getActiveReportService } from "@/lib/reports/active";
import { findCategory, findZone } from "@/lib/theme";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const service = await getActiveReportService();
    const reports = await service.list();
    const csv = reportsToCsv(reports, {
      category: (id) => findCategory(id)?.label ?? id,
      zone: (id) => findZone(id)?.label ?? id,
    });
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="civicpulse-tickets.csv"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
