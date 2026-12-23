import { getActiveMode } from "@/lib/mode/server";
import { getReportService } from "./container";
import type { ReportService } from "./service";

export async function getActiveReportService(): Promise<ReportService> {
  return getReportService(await getActiveMode());
}
