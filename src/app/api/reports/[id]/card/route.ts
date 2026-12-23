import { apiError } from "@/lib/api/errors";
import { getActiveReportService } from "@/lib/reports/active";
import { proofCardSvg } from "@/lib/share/card";
import { theme } from "@/lib/theme";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const report = await (await getActiveReportService()).get(id);
    if (!report || report.status === "merged") {
      return new Response("Proof card not found", { status: 404 });
    }
    if (report.status !== "resolved") {
      return new Response("Proof card is available once the ticket is resolved.", { status: 409 });
    }
    const svg = proofCardSvg(report, theme, new URL(request.url).origin);
    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Content-Disposition": `inline; filename="${report.ref}-proof.svg"`,
        "Cache-Control": "no-store",
        "Content-Security-Policy": "default-src 'none'; img-src data:",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
