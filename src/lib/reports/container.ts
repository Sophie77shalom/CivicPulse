import type { AppMode } from "@/lib/mode";
import { theme } from "@/lib/theme";
import { createTriageRunner } from "@/lib/triage";
import { createReportRepository } from "./factory";
import type { ReportRepository } from "./repository";
import { buildSeedReports } from "./seed";
import { createReportService, type ReportService } from "./service";

type ModeCache = {
  repositories: Partial<Record<AppMode, ReportRepository>>;
  services: Partial<Record<AppMode, Promise<ReportService>>>;
};

type ServiceCache = { __civicpulseModeCache?: ModeCache };

const cache = globalThis as typeof globalThis & ServiceCache;

function modeCache(): ModeCache {
  cache.__civicpulseModeCache ??= { repositories: {}, services: {} };
  return cache.__civicpulseModeCache;
}

function repositoryFor(mode: AppMode): ReportRepository {
  const { repositories } = modeCache();
  const existing = repositories[mode];
  if (existing) return existing;
  const repository = createReportRepository(process.env, mode);
  repositories[mode] = repository;
  return repository;
}

async function bootstrap(mode: AppMode): Promise<ReportService> {
  const repository = repositoryFor(mode);
  if (mode === "demo") {
    const existing = await repository.list();
    if (existing.length === 0) {
      await repository.upsertMany(buildSeedReports(theme, new Date()));
      console.info("[civicpulse] Seeded the demo workspace.");
    }
  }
  const triage = createTriageRunner({ theme });
  return createReportService({ repository, theme, triage });
}

export function getReportService(mode: AppMode): Promise<ReportService> {
  const { services } = modeCache();
  const existing = services[mode];
  if (existing) return existing;
  const service = bootstrap(mode).catch((error) => {
    delete services[mode];
    throw error;
  });
  services[mode] = service;
  return service;
}

export async function resetDemoStore(): Promise<number> {
  const repository = repositoryFor("demo");
  await repository.deleteAll();
  const seeded = buildSeedReports(theme, new Date());
  await repository.upsertMany(seeded);
  return seeded.length;
}
