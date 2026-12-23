import { normalizeStoredReport, type Report } from "@/lib/domain/types";
import type { AppMode } from "@/lib/mode";
import type { FetchLike } from "@/lib/triage/llm";
import type { ReportRepository } from "./repository";

export type SupabaseConfig = {
  url: string;
  key: string;
};

type ReportRow = {
  id: string;
  status: Report["status"];
  zone_id: string;
  category_id: string;
  created_at: string;
  updated_at: string;
  workspace: AppMode;
  payload: Report;
};

/**
 * PostgREST adapter (no SDK). Uses the service-role key so writes bypass RLS;
 * anonymous reads stay allowed for the public impact log. Rows are scoped to a
 * workspace so demo and live data never mix.
 */
export class SupabaseReportRepository implements ReportRepository {
  private readonly baseUrl: string;

  constructor(
    private readonly config: SupabaseConfig,
    private readonly mode: AppMode = "demo",
    private readonly fetchImpl: FetchLike = fetch,
  ) {
    this.baseUrl = `${config.url.replace(/\/$/, "")}/rest/v1/reports`;
  }

  private get scope(): string {
    return `workspace=eq.${this.mode}`;
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return {
      apikey: this.config.key,
      Authorization: `Bearer ${this.config.key}`,
      "Content-Type": "application/json",
      ...extra,
    };
  }

  private async request(path: string, init: RequestInit = {}): Promise<Response> {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      ...init,
      headers: this.headers((init.headers as Record<string, string>) ?? {}),
      cache: "no-store",
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(
        `Supabase request failed (${response.status})${detail ? `: ${detail.slice(0, 200)}` : ""}`,
      );
    }
    return response;
  }

  private row(report: Report): ReportRow {
    return {
      id: report.id,
      status: report.status,
      zone_id: report.zoneId,
      category_id: report.categoryId,
      created_at: report.createdAt,
      updated_at: report.updatedAt,
      workspace: this.mode,
      payload: report,
    };
  }

  async list(): Promise<Report[]> {
    const response = await this.request(
      `?select=payload&${this.scope}&order=created_at.asc`,
    );
    const rows = (await response.json()) as Array<{ payload: Report }>;
    return rows.map((row) => normalizeStoredReport(row.payload));
  }

  async getById(id: string): Promise<Report | null> {
    const response = await this.request(
      `?select=payload&id=eq.${encodeURIComponent(id)}&${this.scope}&limit=1`,
    );
    const rows = (await response.json()) as Array<{ payload: Report }>;
    const payload = rows[0]?.payload;
    return payload ? normalizeStoredReport(payload) : null;
  }

  async create(report: Report): Promise<void> {
    await this.request("", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(this.row(report)),
    });
  }

  async replace(report: Report): Promise<void> {
    await this.request(`?id=eq.${encodeURIComponent(report.id)}&${this.scope}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(this.row(report)),
    });
  }

  async upsertMany(reports: Report[]): Promise<void> {
    if (!reports.length) return;
    await this.request("?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(reports.map((report) => this.row(report))),
    });
  }

  async deleteAll(): Promise<void> {
    await this.request(`?${this.scope}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
  }
}
