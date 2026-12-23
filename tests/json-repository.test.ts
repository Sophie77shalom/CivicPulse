import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JsonReportRepository } from "@/lib/reports/json-repository";
import { makeReport } from "./helpers";

let dir: string;
let file: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "civicpulse-"));
  file = join(dir, "nested", "reports.json");
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("JsonReportRepository", () => {
  it("starts empty when the data file does not exist", async () => {
    const repo = new JsonReportRepository(file);
    expect(await repo.list()).toEqual([]);
    expect(await repo.getById("missing")).toBeNull();
  });

  it("creates and rehydrates reports across instances", async () => {
    const first = new JsonReportRepository(file);
    await first.create(makeReport({ id: "r1", ref: "CP-1001" }));
    await first.create(makeReport({ id: "r2", ref: "CP-1002" }));

    const second = new JsonReportRepository(file);
    const stored = await second.list();
    expect(stored.map((report) => report.ref)).toEqual(["CP-1001", "CP-1002"]);
    expect((await second.getById("r2"))?.id).toBe("r2");
  });

  it("refuses duplicate ids", async () => {
    const repo = new JsonReportRepository(file);
    await repo.create(makeReport({ id: "r1" }));
    await expect(repo.create(makeReport({ id: "r1" }))).rejects.toThrow(/already exists/);
  });

  it("replaces existing reports and rejects unknown ids", async () => {
    const repo = new JsonReportRepository(file);
    await repo.create(makeReport({ id: "r1" }));
    await repo.replace(makeReport({ id: "r1", title: "Updated title" }));

    expect((await repo.getById("r1"))?.title).toBe("Updated title");
    await expect(repo.replace(makeReport({ id: "ghost" }))).rejects.toThrow(/not found/);
  });

  it("upserts a batch", async () => {
    const repo = new JsonReportRepository(file);
    await repo.create(makeReport({ id: "keep" }));
    await repo.upsertMany([
      makeReport({ id: "keep", title: "Upserted" }),
      makeReport({ id: "fresh", ref: "CP-1009" }),
    ]);

    const stored = await repo.list();
    expect(stored.map((report) => report.id).sort()).toEqual(["fresh", "keep"]);
    expect(stored.find((report) => report.id === "keep")?.title).toBe("Upserted");
  });

  it("returns clones so callers cannot mutate the store", async () => {
    const repo = new JsonReportRepository(file);
    await repo.create(makeReport({ id: "r1", title: "Original" }));

    const listed = await repo.list();
    listed[0].title = "Hacked";
    expect((await repo.getById("r1"))?.title).toBe("Original");
  });

  it("deletes every report and persists the empty store", async () => {
    const repo = new JsonReportRepository(file);
    await repo.upsertMany([makeReport({ id: "r1" }), makeReport({ id: "r2", ref: "CP-1002" })]);
    await repo.deleteAll();

    expect(await repo.list()).toEqual([]);
    expect(await new JsonReportRepository(file).list()).toEqual([]);
  });

  it("recovers the write queue after a failed persist", async () => {
    const repo = new JsonReportRepository(file);
    await repo.create(makeReport({ id: "first", ref: "CP-1001" }));

    await rm(file, { force: true });
    await mkdir(file, { recursive: true });
    await expect(repo.create(makeReport({ id: "blocked" }))).rejects.toBeTruthy();

    await rm(file, { recursive: true, force: true });
    await repo.create(makeReport({ id: "next", ref: "CP-1003" }));

    const reloaded = new JsonReportRepository(file);
    expect((await reloaded.list()).map((report) => report.id).sort()).toEqual([
      "blocked",
      "first",
      "next",
    ]);
  });
});
