import { join } from "node:path";
import { dataFileName, type AppMode } from "@/lib/mode";
import { JsonReportRepository } from "./json-repository";
import type { ReportRepository } from "./repository";
import { SupabaseReportRepository } from "./supabase-repository";

export function resolveDataFilePath(
  env: Record<string, string | undefined> = process.env,
  mode: AppMode = "demo",
): string {
  const file = dataFileName(mode);
  const explicit = env.CIVICPULSE_DATA_DIR?.trim();
  if (explicit) return join(explicit, file);
  if (env.VERCEL) return join("/tmp/civicpulse", file);
  return join(process.cwd(), ".data", file);
}

export function createReportRepository(
  env: Record<string, string | undefined> = process.env,
  mode: AppMode = "demo",
): ReportRepository {
  const url = env.SUPABASE_URL?.trim();
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (url && key) return new SupabaseReportRepository({ url, key }, mode);
  return new JsonReportRepository(resolveDataFilePath(env, mode));
}
