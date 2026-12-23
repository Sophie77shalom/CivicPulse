import { apiError } from "@/lib/api/errors";
import { getActiveReportService } from "@/lib/reports/active";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const DATA_URL = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const service = await getActiveReportService();
    const report = await service.get(id);
    const variant = new URL(request.url).searchParams.get("variant");
    const source =
      variant === "after" ? report?.afterPhotoDataUrl : report?.photoDataUrl;
    if (!source || report?.status === "merged") {
      return new Response("Photo not found", { status: 404 });
    }
    const match = DATA_URL.exec(source);
    if (!match) return new Response("Photo not found", { status: 404 });

    const bytes = Buffer.from(match[2], "base64");
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": match[1],
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
