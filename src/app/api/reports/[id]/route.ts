import { NextResponse } from "next/server";
import { toReportView } from "@/lib/domain/types";
import { apiError, noStore } from "@/lib/api/errors";
import { requireApiSession } from "@/lib/auth/server";
import { getActiveReportService } from "@/lib/reports/active";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireApiSession();
    if (!session) {
      return NextResponse.json(
        { error: "Sign in as a coordinator to update tickets." },
        { status: 401, headers: noStore },
      );
    }
    const { id } = await params;
    const body: unknown = await request.json().catch(() => null);
    const service = await getActiveReportService();
    const report = await service.act(id, body);
    return NextResponse.json({ report: toReportView(report) }, { headers: noStore });
  } catch (error) {
    return apiError(error);
  }
}
