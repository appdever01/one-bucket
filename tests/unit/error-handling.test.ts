import { describe, it, expect } from "vitest";
import { createOneBucket } from "../../src/core/onebucket";
import {
  OneBucketError,
  InvalidConfigError,
  OperationNotSupportedError,
} from "../../src/errors";
import { fileInputToBuffer } from "../../src/utils/stream";
import { join } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";

describe("Config validation", () => {
  it("should throw on null config", () => {
    expect(() => createOneBucket(null as any)).toThrow(InvalidConfigError);
    expect(() => createOneBucket(null as any)).toThrow("non-null object");
  });

  it("should throw on undefined config", () => {
    expect(() => createOneBucket(undefined as any)).toThrow(InvalidConfigError);
  });

  it("should throw on missing provider", () => {
    expect(() => createOneBucket({} as any)).toThrow(InvalidConfigError);
    expect(() => createOneBucket({} as any)).toThrow("provider");
  });

  it("should throw on unknown provider", () => {
    expect(() => createOneBucket({ provider: "ftp" } as any)).toThrow(InvalidConfigError);
    expect(() => createOneBucket({ provider: "ftp" } as any)).toThrow("ftp");
  });

  it("should throw on S3 missing bucket", () => {
    expect(() =>
      createOneBucket({
        provider: "s3",
        region: "us-east-1",
        credentials: { accessKey: "a", secretKey: "b" },
      } as any),
    ).toThrow('Missing required field "bucket"');
  });

  it("should throw on S3 missing credentials", () => {
    expect(() =>
      createOneBucket({
        provider: "s3",
        bucket: "test",
        region: "us-east-1",
      } as any),
    ).toThrow("credentials");
  });

  it("should throw on S3 missing accessKey", () => {
    expect(() =>
      createOneBucket({
        provider: "s3",
        bucket: "test",
        region: "us-east-1",
        credentials: { secretKey: "b" },
      } as any),
    ).toThrow("accessKey");
  });

  it("should throw on R2 missing accountId", () => {
    expect(() =>
      createOneBucket({
        provider: "r2",
        bucket: "test",
        credentials: { accessKey: "a", secretKey: "b" },
      } as any),
    ).toThrow('Missing required field "accountId"');
  });

  it("should throw on Cloudinary missing cloudName", () => {
    expect(() =>
      createOneBucket({
        provider: "cloudinary",
        apiKey: "k",
        apiSecret: "s",
      } as any),
    ).toThrow('Missing required field "cloudName"');
  });

  it("should throw on Local missing directory", () => {
    expect(() => createOneBucket({ provider: "local" } as any)).toThrow(
      'Missing required field "directory"',
    );
  });
});

describe("Input validation", () => {
  let fb: ReturnType<typeof createOneBucket>;
  let testDir: string;

  beforeAll(async () => {
    testDir = await mkdtemp(join(tmpdir(), "fb-err-"));
    fb = createOneBucket({ provider: "local", directory: testDir });
  });

  afterAll(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  it("should throw on empty path for upload", async () => {
    await expect(fb.upload({ file: Buffer.from("x"), path: "" })).rejects.toThrow(
      OneBucketError,
    );
    await expect(fb.upload({ file: Buffer.from("x"), path: "" })).rejects.toThrow("path");
  });

  it("should throw on null path for download", async () => {
    await expect(fb.download(null as any)).rejects.toThrow(OneBucketError);
  });

  it("should throw on null path for delete", async () => {
    await expect(fb.delete(undefined as any)).rejects.toThrow(OneBucketError);
  });

  it("should throw on null path for exists", async () => {
    await expect(fb.exists("" as any)).rejects.toThrow(OneBucketError);
  });

  it("should throw on null path for getUrl", async () => {
    await expect(fb.getUrl(null as any)).rejects.toThrow(OneBucketError);
  });

  it("should throw on null file for upload", async () => {
    await expect(
      fb.upload({ file: null as any, path: "test.txt" }),
    ).rejects.toThrow(OneBucketError);
    await expect(
      fb.upload({ file: null as any, path: "test.txt" }),
    ).rejects.toThrow("file");
  });

  it("should throw on missing expiresIn for getSignedUrl", async () => {
    await expect(fb.getSignedUrl("a.txt", {} as any)).rejects.toThrow(
      OneBucketError,
    );
    await expect(fb.getSignedUrl("a.txt", {} as any)).rejects.toThrow("expiresIn");
  });

  it("should throw on negative expiresIn for getSignedUrl", async () => {
    await expect(fb.getSignedUrl("a.txt", { expiresIn: -1 })).rejects.toThrow(
      OneBucketError,
    );
    await expect(fb.getSignedUrl("a.txt", { expiresIn: -1 })).rejects.toThrow(
      "positive",
    );
  });

  it("should throw on zero expiresIn for getSignedUrl", async () => {
    await expect(fb.getSignedUrl("a.txt", { expiresIn: 0 })).rejects.toThrow(
      OneBucketError,
    );
  });

  it("should throw on negative expiresIn for createUploadUrl", async () => {
    await expect(
      fb.createUploadUrl({ path: "a.txt", expiresIn: -5 }),
    ).rejects.toThrow(OneBucketError);
  });
});

describe("File input validation", () => {
  it("should throw OneBucketError on null input", async () => {
    await expect(fileInputToBuffer(null as any)).rejects.toThrow(OneBucketError);
    await expect(fileInputToBuffer(null as any)).rejects.toThrow("null or undefined");
  });

  it("should throw OneBucketError on undefined input", async () => {
    await expect(fileInputToBuffer(undefined as any)).rejects.toThrow(OneBucketError);
  });

  it("should throw OneBucketError on empty string input", async () => {
    await expect(fileInputToBuffer("")).rejects.toThrow(OneBucketError);
    await expect(fileInputToBuffer("")).rejects.toThrow("empty");
  });

  it("should throw OneBucketError on file not found", async () => {
    await expect(
      fileInputToBuffer("/nonexistent/path/file.txt"),
    ).rejects.toThrow(OneBucketError);
    await expect(
      fileInputToBuffer("/nonexistent/path/file.txt"),
    ).rejects.toThrow("not found");
  });

  it("should throw OneBucketError on unsupported type", async () => {
    await expect(fileInputToBuffer(12345 as any)).rejects.toThrow(OneBucketError);
    await expect(fileInputToBuffer(12345 as any)).rejects.toThrow("Unsupported");
  });
});

describe("Operation not supported errors", () => {
  let fb: ReturnType<typeof createOneBucket>;
  let testDir: string;

  beforeAll(async () => {
    testDir = await mkdtemp(join(tmpdir(), "fb-ops-"));
    fb = createOneBucket({ provider: "local", directory: testDir });
  });

  afterAll(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  it("should throw OperationNotSupportedError for getSignedUrl on local", async () => {
    await expect(
      fb.getSignedUrl("test.txt", { expiresIn: 3600 }),
    ).rejects.toThrow(OperationNotSupportedError);
    await expect(
      fb.getSignedUrl("test.txt", { expiresIn: 3600 }),
    ).rejects.toThrow("local");
  });

  it("should throw OperationNotSupportedError for createUploadUrl on local", async () => {
    await expect(
      fb.createUploadUrl({ path: "test.txt" }),
    ).rejects.toThrow(OperationNotSupportedError);
  });
});

describe("All errors are instanceof OneBucketError", () => {
  it("InvalidConfigError extends OneBucketError", () => {
    const err = new InvalidConfigError("test");
    expect(err).toBeInstanceOf(OneBucketError);
    expect(err).toBeInstanceOf(Error);
    expect(err.code).toBe("INVALID_CONFIG");
  });

  it("OperationNotSupportedError extends OneBucketError", () => {
    const err = new OperationNotSupportedError("op", "provider");
    expect(err).toBeInstanceOf(OneBucketError);
    expect(err.code).toBe("OPERATION_NOT_SUPPORTED");
  });

  it("all errors have .code for programmatic handling", () => {
    const config = new InvalidConfigError("bad");
    const notSupported = new OperationNotSupportedError("op", "p");
    const base = new OneBucketError("msg", "CUSTOM");

    expect(config.code).toBe("INVALID_CONFIG");
    expect(notSupported.code).toBe("OPERATION_NOT_SUPPORTED");
    expect(base.code).toBe("CUSTOM");
  });
});
