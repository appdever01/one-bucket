import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { join } from "node:path";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { Readable } from "node:stream";
import { LocalAdapter } from "../../src/providers/local";
import { FileNotFoundError, OperationNotSupportedError } from "../../src/errors";

describe("LocalAdapter", () => {
  let adapter: LocalAdapter;
  let testDir: string;

  beforeEach(async () => {
    testDir = await mkdtemp(join(tmpdir(), "onebucket-test-"));
    adapter = new LocalAdapter({
      provider: "local",
      directory: testDir,
      baseUrl: "http://localhost:3000/files",
    });
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  describe("upload", () => {
    it("should upload a buffer", async () => {
      const buffer = Buffer.from("hello world");
      const result = await adapter.upload({
        file: buffer,
        path: "test/hello.txt",
      });

      expect(result.path).toBe("test/hello.txt");
      expect(result.size).toBe(11);
      expect(result.contentType).toBe("text/plain");
      expect(result.url).toBe("http://localhost:3000/files/test/hello.txt");

      const content = await readFile(join(testDir, "test", "hello.txt"), "utf-8");
      expect(content).toBe("hello world");
    });

    it("should upload a stream", async () => {
      const stream = Readable.from(Buffer.from("stream content"));
      const result = await adapter.upload({
        file: stream,
        path: "streams/data.txt",
      });

      expect(result.path).toBe("streams/data.txt");

      const content = await readFile(join(testDir, "streams", "data.txt"), "utf-8");
      expect(content).toBe("stream content");
    });

    it("should create nested directories", async () => {
      const buffer = Buffer.from("nested");
      const result = await adapter.upload({
        file: buffer,
        path: "a/b/c/d/file.txt",
      });

      expect(result.path).toBe("a/b/c/d/file.txt");
    });

    it("should use custom content type", async () => {
      const buffer = Buffer.from("{}");
      const result = await adapter.upload({
        file: buffer,
        path: "data.bin",
        contentType: "application/json",
      });

      expect(result.contentType).toBe("application/json");
    });
  });

  describe("delete", () => {
    it("should delete a file", async () => {
      await adapter.upload({ file: Buffer.from("test"), path: "delete-me.txt" });
      await adapter.delete("delete-me.txt");
      const exists = await adapter.exists("delete-me.txt");
      expect(exists).toBe(false);
    });

    it("should throw FileNotFoundError for missing file", async () => {
      await expect(adapter.delete("nonexistent.txt")).rejects.toThrow(FileNotFoundError);
    });
  });

  describe("download", () => {
    it("should download a file as stream", async () => {
      await adapter.upload({ file: Buffer.from("download me"), path: "dl.txt" });
      const result = await adapter.download("dl.txt");

      expect(result.contentType).toBe("text/plain");
      expect(result.size).toBe(11);
      expect(result.body).toBeInstanceOf(Readable);
    });

    it("should throw FileNotFoundError for missing file", async () => {
      await expect(adapter.download("missing.txt")).rejects.toThrow(FileNotFoundError);
    });
  });

  describe("exists", () => {
    it("should return true for existing file", async () => {
      await adapter.upload({ file: Buffer.from("x"), path: "exist.txt" });
      expect(await adapter.exists("exist.txt")).toBe(true);
    });

    it("should return false for non-existing file", async () => {
      expect(await adapter.exists("nope.txt")).toBe(false);
    });
  });

  describe("getUrl", () => {
    it("should return URL with baseUrl", async () => {
      const url = await adapter.getUrl("images/photo.png");
      expect(url).toBe("http://localhost:3000/files/images/photo.png");
    });

    it("should return URL with custom domain", async () => {
      const domainAdapter = new LocalAdapter({
        provider: "local",
        directory: testDir,
        domain: "https://cdn.example.com",
      });

      const url = await domainAdapter.getUrl("images/photo.png");
      expect(url).toBe("https://cdn.example.com/images/photo.png");
    });
  });

  describe("list", () => {
    it("should list files", async () => {
      await adapter.upload({ file: Buffer.from("a"), path: "files/a.txt" });
      await adapter.upload({ file: Buffer.from("b"), path: "files/b.txt" });
      await adapter.upload({ file: Buffer.from("c"), path: "other/c.txt" });

      const result = await adapter.list({ prefix: "files" });
      expect(result.files).toHaveLength(2);
      expect(result.files.map((f) => f.path).sort()).toEqual([
        "files/a.txt",
        "files/b.txt",
      ]);
    });

    it("should list all files without prefix", async () => {
      await adapter.upload({ file: Buffer.from("a"), path: "a.txt" });
      await adapter.upload({ file: Buffer.from("b"), path: "b.txt" });

      const result = await adapter.list();
      expect(result.files).toHaveLength(2);
    });

    it("should return empty for missing directory", async () => {
      const result = await adapter.list({ prefix: "nonexistent" });
      expect(result.files).toHaveLength(0);
    });
  });

  describe("getSignedUrl", () => {
    it("should throw OperationNotSupportedError", async () => {
      await expect(
        adapter.getSignedUrl("file.txt", { expiresIn: 3600 }),
      ).rejects.toThrow(OperationNotSupportedError);
    });
  });

  describe("createUploadUrl", () => {
    it("should throw OperationNotSupportedError", async () => {
      await expect(
        adapter.createUploadUrl({ path: "file.txt" }),
      ).rejects.toThrow(OperationNotSupportedError);
    });
  });
});
