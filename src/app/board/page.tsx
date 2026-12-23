import type { Metadata } from "next";
import { BoardClient } from "@/components/board/board-client";
import { requirePageSession } from "@/lib/auth/server";
import { toReportView } from "@/lib/domain/types";
import { getActiveReportService } from "@/lib/reports/active";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Triage board",
  description: "Prioritized community tickets with duplicate clusters and resolved proof.",
};

export default async function BoardPage() {
  const session = await requirePageSession("/board");
  const service = await getActiveReportService();
  const reports = (await service.list()).map(toReportView);
  return (
    <BoardClient
      initialReports={reports}
      coordinatorName={session.name}
      sessionExpiresAt={new Date(session.expiresAt).toISOString()}
    />
  );
}
