import type { Report } from "@/lib/domain/types";

export interface ReportRepository {
  list(): Promise<Report[]>;
  getById(id: string): Promise<Report | null>;
  create(report: Report): Promise<void>;
  replace(report: Report): Promise<void>;
  upsertMany(reports: Report[]): Promise<void>;
  deleteAll(): Promise<void>;
}
