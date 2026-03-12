import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { join } from "node:path";
import { mkdtemp, rm, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createOneBucket } from "../../src/core/onebucket";
import { migrate } from "../../src/core/migrate";
import type { OneBucket } from "../../src/core/onebucket";
import type { MigrateProgress } from "../../src/types";

describe("migrate", () => {
  let sourceDir: string;
  let targetDir: string;
  let source: OneBucket;
  let target: OneBucket;

  beforeEach(async () => {
    sourceDir = await mkdtemp(join(tmpdir(), "fb-migrate-src-"));
    targetDir = await mkdtemp(join(tmpdir(), "fb-migrate-dst-"));
    source = createOneBucket({ provider: "local", directory: sourceDir });
    target = createOneBucket({ provider: "local", directory: targetDir });
  });

  afterEach(async () => {
    await rm(sourceDir, { recursive: true, force: true });
    await rm(targetDir, { recursive: true, force: true });
  });

  async function seedFile(path: string, content: string) {
    await source.upload({ file: Buffer.from(content), path });
  }

  it("should migrate all files from source to target", async () => {
    await seedFile("a.txt", "file a");
    await seedFile("b.txt", "file b");
    await seedFile("sub/c.txt", "file c");

    const result = await migrate(source, target, {});

    expect(result.total).toBe(3);
    expect(result.completed).toBe(3);
    expect(result.failed).toBe(0);
    expect(result.skipped).toBe(0);
    expect(result.dryRun).toBe(false);

    const aContent = await readFile(join(targetDir, "a.txt"), "utf-8");
    expect(aContent).toBe("file a");

    const cContent = await readFile(join(targetDir, "sub/c.txt"), "utf-8");
    expect(cContent).toBe("file c");
  });

  it("should migrate only files matching prefix", async () => {
    await seedFile("images/1.png", "img1");
    await seedFile("images/2.png", "img2");
    await seedFile("docs/readme.md", "readme");

    const result = await migrate(source, target, { prefix: "images/" });

    expect(result.total).toBe(2);
    expect(result.completed).toBe(2);

    expect(await target.exists("images/1.png")).toBe(true);
    expect(await target.exists("images/2.png")).toBe(true);
    expect(await target.exists("docs/readme.md")).toBe(false);
  });

  it("should skip existing files when overwrite is false", async () => {
    await seedFile("a.txt", "original");
    await target.upload({ file: Buffer.from("existing"), path: "a.txt" });

    const result = await migrate(source, target, { overwrite: false });

    expect(result.skipped).toBe(1);
    expect(result.completed).toBe(0);

    const content = await readFile(join(targetDir, "a.txt"), "utf-8");
    expect(content).toBe("existing");
  });

  it("should overwrite existing files when overwrite is true", async () => {
    await seedFile("a.txt", "updated");
    await target.upload({ file: Buffer.from("old"), path: "a.txt" });

    const result = await migrate(source, target, { overwrite: true });

    expect(result.completed).toBe(1);
    expect(result.skipped).toBe(0);

    const content = await readFile(join(targetDir, "a.txt"), "utf-8");
    expect(content).toBe("updated");
  });

  it("should perform dry run without transferring files", async () => {
    await seedFile("a.txt", "content");
    await seedFile("b.txt", "content");

    const result = await migrate(source, target, { dryRun: true });

    expect(result.total).toBe(2);
    expect(result.completed).toBe(2);
    expect(result.dryRun).toBe(true);
    expect(result.files).toHaveLength(2);

    expect(await target.exists("a.txt")).toBe(false);
    expect(await target.exists("b.txt")).toBe(false);
  });

  it("should call onProgress for each file", async () => {
    await seedFile("a.txt", "a");
    await seedFile("b.txt", "b");

    const progressUpdates: MigrateProgress[] = [];

    await migrate(source, target, {
      concurrency: 1,
      onProgress: (p) => progressUpdates.push({ ...p }),
    });

    expect(progressUpdates.length).toBeGreaterThanOrEqual(2);
    const last = progressUpdates[progressUpdates.length - 1];
    expect(last.completed).toBe(2);
    expect(last.total).toBe(2);
  });

  it("should skip failed files and continue by default", async () => {
    await seedFile("a.txt", "ok");
    await seedFile("b.txt", "also ok");

    const badTarget = createOneBucket({
      provider: "local",
      directory: "/nonexistent/readonly/path",
    });

    const errors: string[] = [];
    const result = await migrate(source, badTarget, {
      concurrency: 1,
      onError: (e) => {
        errors.push(e.path);
        return "skip";
      },
    });

    expect(result.failed).toBe(2);
    expect(result.completed).toBe(0);
    expect(errors).toHaveLength(2);
  });

  it("should abort migration when onError returns abort", async () => {
    await seedFile("1.txt", "one");
    await seedFile("2.txt", "two");
    await seedFile("3.txt", "three");

    const badTarget = createOneBucket({
      provider: "local",
      directory: "/nonexistent/path/that/wont/work",
    });

    const result = await migrate(source, badTarget, {
      concurrency: 1,
      onError: () => "abort",
    });

    expect(result.errors.length).toBeGreaterThanOrEqual(1);
    expect(result.completed).toBe(0);
  });

  it("should return empty result when source has no files", async () => {
    const result = await migrate(source, target);

    expect(result.total).toBe(0);
    expect(result.completed).toBe(0);
    expect(result.files).toHaveLength(0);
  });

  it("should throw when source or target is missing", async () => {
    await expect(migrate(null as any, target)).rejects.toThrow(
      "Both source and target",
    );
    await expect(migrate(source, null as any)).rejects.toThrow(
      "Both source and target",
    );
  });
});
