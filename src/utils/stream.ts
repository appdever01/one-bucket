import { Readable } from "node:stream";
import { readFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import type { FileInput } from "@/types";
import { OneBucketError } from "@/errors";

export async function fileInputToBuffer(input: FileInput): Promise<Buffer> {
  if (input == null) {
    throw new OneBucketError(
      "File input is null or undefined. Expected a Buffer, Readable stream, file path string, or base64 string",
      "INVALID_INPUT",
    );
  }

  if (Buffer.isBuffer(input)) {
    return input;
  }

  if (input instanceof Readable) {
    return streamToBuffer(input);
  }

  if (typeof input === "string") {
    if (input.length === 0) {
      throw new OneBucketError(
        "File input string is empty. Expected a file path or base64 string",
        "INVALID_INPUT",
      );
    }

    if (isBase64(input)) {
      return Buffer.from(input, "base64");
    }

    try {
      return await readFile(input);
    } catch (err: any) {
      if (err?.code === "ENOENT") {
        throw new OneBucketError(
          `File not found at path: "${input}". If this is meant to be file content, pass it as a Buffer instead`,
          "INVALID_INPUT",
        );
      }
      if (err?.code === "EACCES") {
        throw new OneBucketError(
          `Permission denied reading file: "${input}"`,
          "PERMISSION_DENIED",
        );
      }
      throw new OneBucketError(
        `Failed to read file at path: "${input}": ${err?.message || "Unknown error"}`,
        "READ_ERROR",
      );
    }
  }

  throw new OneBucketError(
    `Unsupported file input type: ${typeof input}. Expected a Buffer, Readable stream, file path string, or base64 string`,
    "INVALID_INPUT",
  );
}

export function fileInputToStream(input: FileInput): Readable {
  if (input == null) {
    throw new OneBucketError(
      "File input is null or undefined. Expected a Buffer, Readable stream, file path string, or base64 string",
      "INVALID_INPUT",
    );
  }

  if (Buffer.isBuffer(input)) {
    return Readable.from(input);
  }

  if (input instanceof Readable) {
    return input;
  }

  if (typeof input === "string") {
    if (input.length === 0) {
      throw new OneBucketError(
        "File input string is empty. Expected a file path or base64 string",
        "INVALID_INPUT",
      );
    }

    if (isBase64(input)) {
      return Readable.from(Buffer.from(input, "base64"));
    }

    return createReadStream(input);
  }

  throw new OneBucketError(
    `Unsupported file input type: ${typeof input}. Expected a Buffer, Readable stream, file path string, or base64 string`,
    "INVALID_INPUT",
  );
}

export async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  try {
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  } catch (err: any) {
    throw new OneBucketError(
      `Failed to read from stream: ${err?.message || "Unknown error"}`,
      "READ_ERROR",
    );
  }
}

function isBase64(str: string): boolean {
  if (str.length < 64) return false;
  return /^[A-Za-z0-9+/]+=*$/.test(str);
}
