import { describe, it, expect } from "vitest";
import {
  OneBucketError,
  ProviderError,
  FileNotFoundError,
  UploadFailedError,
  InvalidConfigError,
  OperationNotSupportedError,
} from "../../src/errors";

describe("Error classes", () => {
  it("OneBucketError should have correct properties", () => {
    const error = new OneBucketError("test error", "TEST_CODE");
    expect(error.message).toBe("test error");
    expect(error.code).toBe("TEST_CODE");
    expect(error.name).toBe("OneBucketError");
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(OneBucketError);
  });

  it("ProviderError should contain provider info and original error message", () => {
    const cause = new Error("connection timeout");
    const error = new ProviderError("upload failed", "s3", cause);
    expect(error.provider).toBe("s3");
    expect(error.cause).toBe(cause);
    expect(error.code).toBe("PROVIDER_ERROR");
    expect(error.message).toContain("s3");
    expect(error.message).toContain("connection timeout");
  });

  it("ProviderError without cause should still format nicely", () => {
    const error = new ProviderError("something broke", "r2");
    expect(error.message).toBe("[r2] something broke");
    expect(error.cause).toBeUndefined();
  });

  it("FileNotFoundError should contain file path", () => {
    const error = new FileNotFoundError("uploads/photo.png");
    expect(error.filePath).toBe("uploads/photo.png");
    expect(error.code).toBe("FILE_NOT_FOUND");
    expect(error.message).toContain("uploads/photo.png");
  });

  it("UploadFailedError should contain file path and cause message", () => {
    const cause = new Error("network timeout");
    const error = new UploadFailedError("file.txt", cause);
    expect(error.filePath).toBe("file.txt");
    expect(error.cause).toBe(cause);
    expect(error.code).toBe("UPLOAD_FAILED");
    expect(error.message).toContain("file.txt");
    expect(error.message).toContain("network timeout");
  });

  it("UploadFailedError without cause should still format nicely", () => {
    const error = new UploadFailedError("file.txt");
    expect(error.message).toBe('Upload failed for "file.txt"');
    expect(error.cause).toBeUndefined();
  });

  it("InvalidConfigError should have correct code", () => {
    const error = new InvalidConfigError("bad config");
    expect(error.code).toBe("INVALID_CONFIG");
    expect(error.name).toBe("InvalidConfigError");
  });

  it("OperationNotSupportedError should contain operation and provider", () => {
    const error = new OperationNotSupportedError("getSignedUrl", "local");
    expect(error.code).toBe("OPERATION_NOT_SUPPORTED");
    expect(error.operation).toBe("getSignedUrl");
    expect(error.provider).toBe("local");
    expect(error.message).toContain("getSignedUrl");
    expect(error.message).toContain("local");
  });

  it("all errors should be catchable as OneBucketError", () => {
    const errors: OneBucketError[] = [
      new OneBucketError("base"),
      new ProviderError("p", "s3"),
      new FileNotFoundError("f.txt"),
      new UploadFailedError("f.txt"),
      new InvalidConfigError("bad"),
      new OperationNotSupportedError("op", "local"),
    ];

    for (const error of errors) {
      expect(error).toBeInstanceOf(OneBucketError);
      expect(error).toBeInstanceOf(Error);
      expect(typeof error.code).toBe("string");
      expect(typeof error.message).toBe("string");
      expect(typeof error.name).toBe("string");
    }
  });
});
