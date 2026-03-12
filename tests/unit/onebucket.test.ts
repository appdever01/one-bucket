import { describe, it, expect } from "vitest";
import { join } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createOneBucket, OneBucket } from "../../src/core/onebucket";
import { InvalidConfigError } from "../../src/errors";

describe("createOneBucket", () => {
  it("should create a OneBucket instance for local provider", async () => {
    const testDir = await mkdtemp(join(tmpdir(), "fb-test-"));
    const fb = createOneBucket({ provider: "local", directory: testDir });

    expect(fb).toBeInstanceOf(OneBucket);
    expect(fb.provider).toBe("local");

    await rm(testDir, { recursive: true, force: true });
  });

  it("should throw InvalidConfigError for unknown provider", () => {
    expect(() =>
      createOneBucket({ provider: "unknown" as any }),
    ).toThrow(InvalidConfigError);
  });
});

describe("OneBucket with local provider", () => {
  let fb: OneBucket;
  let testDir: string;

  it("should perform full lifecycle", async () => {
    testDir = await mkdtemp(join(tmpdir(), "fb-lifecycle-"));
    fb = createOneBucket({
      provider: "local",
      directory: testDir,
      baseUrl: "http://localhost:8080/assets",
    });

    const uploadResult = await fb.upload({
      file: Buffer.from("lifecycle test"),
      path: "test/lifecycle.txt",
    });
    expect(uploadResult.path).toBe("test/lifecycle.txt");
    expect(uploadResult.url).toBe("http://localhost:8080/assets/test/lifecycle.txt");

    const exists = await fb.exists("test/lifecycle.txt");
    expect(exists).toBe(true);

    const url = await fb.getUrl("test/lifecycle.txt");
    expect(url).toBe("http://localhost:8080/assets/test/lifecycle.txt");

    const listResult = await fb.list({ prefix: "test" });
    expect(listResult.files).toHaveLength(1);
    expect(listResult.files[0].path).toBe("test/lifecycle.txt");

    await fb.delete("test/lifecycle.txt");
    const existsAfter = await fb.exists("test/lifecycle.txt");
    expect(existsAfter).toBe(false);

    await rm(testDir, { recursive: true, force: true });
  });
});
