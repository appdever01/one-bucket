import { describe, it, expect } from "vitest";
import {
  normalizePath,
  joinPath,
  getDirectory,
  getFilename,
} from "../../src/utils/path";
import { resolveMimeType } from "../../src/utils/mime";
import { fileInputToBuffer } from "../../src/utils/stream";
import { Readable } from "node:stream";

describe("path utils", () => {
  describe("normalizePath", () => {
    it("should strip leading slashes", () => {
      expect(normalizePath("/uploads/file.txt")).toBe("uploads/file.txt");
      expect(normalizePath("///a/b/c")).toBe("a/b/c");
    });

    it("should collapse multiple slashes", () => {
      expect(normalizePath("a//b///c")).toBe("a/b/c");
    });

    it("should handle clean paths", () => {
      expect(normalizePath("uploads/file.txt")).toBe("uploads/file.txt");
    });
  });

  describe("joinPath", () => {
    it("should join path segments", () => {
      expect(joinPath("uploads", "images", "photo.png")).toBe("uploads/images/photo.png");
    });

    it("should filter empty segments", () => {
      expect(joinPath("", "uploads", "", "file.txt")).toBe("uploads/file.txt");
    });
  });

  describe("getDirectory", () => {
    it("should return directory", () => {
      expect(getDirectory("uploads/images/photo.png")).toBe("uploads/images");
    });

    it("should return empty for root files", () => {
      expect(getDirectory("file.txt")).toBe("");
    });
  });

  describe("getFilename", () => {
    it("should return filename", () => {
      expect(getFilename("uploads/images/photo.png")).toBe("photo.png");
    });

    it("should return the input for root files", () => {
      expect(getFilename("file.txt")).toBe("file.txt");
    });
  });
});

describe("mime utils", () => {
  it("should resolve common types", () => {
    expect(resolveMimeType("photo.png")).toBe("image/png");
    expect(resolveMimeType("doc.pdf")).toBe("application/pdf");
    expect(resolveMimeType("style.css")).toBe("text/css");
    expect(resolveMimeType("script.js")).toBe("application/javascript");
  });

  it("should fallback to octet-stream", () => {
    expect(resolveMimeType("file.xyz123")).toBe("application/octet-stream");
  });
});

describe("stream utils", () => {
  it("should convert buffer to buffer", async () => {
    const buf = Buffer.from("test");
    const result = await fileInputToBuffer(buf);
    expect(result).toBe(buf);
  });

  it("should convert stream to buffer", async () => {
    const stream = Readable.from(Buffer.from("stream data"));
    const result = await fileInputToBuffer(stream);
    expect(result.toString()).toBe("stream data");
  });

  it("should convert base64 to buffer", async () => {
    const base64 = Buffer.from("hello world this is a long enough base64 string to pass the length check").toString("base64");
    const result = await fileInputToBuffer(base64);
    expect(result.toString()).toBe("hello world this is a long enough base64 string to pass the length check");
  });
});
