import type { Report } from "@/lib/domain/types";
import type { ReportRepository } from "@/lib/reports/repository";

export class MemoryRepository implements ReportRepository {
  items: Report[];

  constructor(seed: Report[] = []) {
    this.items = structuredClone(seed);
  }

  async list(): Promise<Report[]> {
    return structuredClone(this.items);
  }

  async getById(id: string): Promise<Report | null> {
    const found = this.items.find((item) => item.id === id);
    return found ? structuredClone(found) : null;
  }

  async create(report: Report): Promise<void> {
    if (this.items.some((item) => item.id === report.id)) {
      throw new Error(`Report ${report.id} already exists.`);
    }
    this.items.push(structuredClone(report));
  }

  async replace(report: Report): Promise<void> {
    const index = this.items.findIndex((item) => item.id === report.id);
    if (index === -1) throw new Error(`Report ${report.id} was not found.`);
    this.items[index] = structuredClone(report);
  }

  async upsertMany(reports: Report[]): Promise<void> {
    for (const report of reports) {
      const index = this.items.findIndex((item) => item.id === report.id);
      if (index === -1) this.items.push(structuredClone(report));
      else this.items[index] = structuredClone(report);
    }
  }

  async deleteAll(): Promise<void> {
    this.items = [];
  }
}

export function makeReport(overrides: Partial<Report> = {}): Report {
  const createdAt = overrides.createdAt ?? "2026-11-20T08:00:00.000Z";
  return {
    id: "report-1",
    ref: "CP-1001",
    createdAt,
    updatedAt: createdAt,
    rawText: "Live wire hanging by the Stage 2 bus stop",
    title: "Live wire at Stage 2 stop",
    categoryId: "safety",
    zoneId: "stage-2",
    landmark: "Bus stop",
    channel: "web",
    language: "en",
    photoDataUrl: null,
    afterPhotoDataUrl: null,
    urgency: "critical",
    urgencyRationale: "Live electrical hazard beside a busy stop.",
    triageSource: "rules",
    triagePending: false,
    status: "open",
    reportCount: 1,
    reporterId: null,
    assignee: null,
    resolutionNote: null,
    followUpOn: null,
    firstResponseAt: null,
    resolvedAt: null,
    duplicateOf: null,
    verifications: [],
    communityVerifiedAt: null,
    lastStillAt: null,
    timeline: [{ at: createdAt, type: "submitted" }],
    ...overrides,
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
