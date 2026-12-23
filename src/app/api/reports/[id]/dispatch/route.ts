import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api/errors";
import { requireApiSession } from "@/lib/auth/server";
import { generateDispatchPacket } from "@/lib/dispatch/generate";
import { ReportError } from "@/lib/reports/service";
import { getActiveReportService } from "@/lib/reports/active";
import { theme } from "@/lib/theme";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireApiSession();
    if (!session) {
      return NextResponse.json(
        { error: "Sign in as a coordinator to build dispatch packets." },
        { status: 401, headers: noStore },
      );
    }
    const { id } = await params;
    const service = await getActiveReportService();
    const report = await service.get(id);
    if (!report) throw new ReportError("That report was not found.", 404);
    if (report.status === "merged") {
      throw new ReportError("This report was merged into another ticket.", 409);
    }
    const packet = await generateDispatchPacket(report, theme);
    return NextResponse.json({ packet }, { headers: noStore });
  } catch (error) {
    return apiError(error);
  }
}
