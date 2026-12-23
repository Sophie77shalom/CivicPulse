import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { normalizeStoredReport, type Report } from "@/lib/domain/types";
import type { ReportRepository } from "./repository";

const RENAME_ATTEMPTS = 4;
const RENAME_RETRY_MS = 25;

async function renameWithRetry(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await rename(from, to);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      const transient = code === "EPERM" || code === "EBUSY" || code === "EACCES";
      if (!transient || attempt >= RENAME_ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, RENAME_RETRY_MS * attempt));
    }
  }
}

/**
 * Single-node JSON store. Writes are snapshotted and serialized, then swapped in
 * via rename so a crash mid-write cannot truncate the demo dataset.
 */
export class JsonReportRepository implements ReportRepository {
  private items: Report[] | null = null;
  private writeTail: Promise<void> = Promise.resolve();
  private writeSeq = 0;

  constructor(private readonly filePath: string) {}

  private async ensureLoaded(): Promise<Report[]> {
    if (this.items) return this.items;
    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        throw new Error(`Report data at ${this.filePath} is not an array.`);
      }
      this.items = (parsed as Report[]).map(normalizeStoredReport);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        this.items = [];
        return this.items;
      }
      throw error;
    }
    return this.items;
  }

  private async persist(): Promise<void> {
    const snapshot = JSON.stringify(this.items ?? [], null, 2);
    // Every caller sees its own write result, but a failure must not poison the queue.
    const write = this.writeTail.then(() => this.writeSnapshot(snapshot));
    this.writeTail = write.catch(() => {});
    return write;
  }

  private async writeSnapshot(snapshot: string): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    this.writeSeq += 1;
    const tempPath = `${this.filePath}.${process.pid}.${Date.now()}.${this.writeSeq}.tmp`;
    await writeFile(tempPath, snapshot, "utf8");
    try {
      await renameWithRetry(tempPath, this.filePath);
    } catch (error) {
      await rm(tempPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  async list(): Promise<Report[]> {
    const items = await this.ensureLoaded();
    return structuredClone(items);
  }

  async getById(id: string): Promise<Report | null> {
    const items = await this.ensureLoaded();
    const found = items.find((report) => report.id === id);
    return found ? structuredClone(found) : null;
  }

  async create(report: Report): Promise<void> {
    const items = await this.ensureLoaded();
    if (items.some((item) => item.id === report.id)) {
      throw new Error(`Report ${report.id} already exists.`);
    }
    items.push(structuredClone(report));
    await this.persist();
  }

  async replace(report: Report): Promise<void> {
    const items = await this.ensureLoaded();
    const index = items.findIndex((item) => item.id === report.id);
    if (index === -1) throw new Error(`Report ${report.id} was not found.`);
    items[index] = structuredClone(report);
    await this.persist();
  }

  async upsertMany(reports: Report[]): Promise<void> {
    const items = await this.ensureLoaded();
    for (const report of reports) {
      const index = items.findIndex((item) => item.id === report.id);
      if (index === -1) items.push(structuredClone(report));
      else items[index] = structuredClone(report);
    }
    await this.persist();
  }

  async deleteAll(): Promise<void> {
    const items = await this.ensureLoaded();
    items.length = 0;
    await this.persist();
  }
}
