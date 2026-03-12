import { createReadStream, createWriteStream } from "node:fs";
import {
  writeFile,
  unlink,
  stat,
  readdir,
  access,
  mkdir,
} from "node:fs/promises";
import { join, dirname, relative } from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import type {
  StorageAdapter,
  LocalConfig,
  UploadOptions,
  UploadResult,
  DownloadResult,
  ListOptions,
  ListResult,
  SignedUrlOptions,
  UploadUrlOptions,
} from "@/types";
import {
  normalizePath,
  resolveMimeType,
  fileInputToBuffer,
  logger,
} from "@/utils";
import {
  ProviderError,
  FileNotFoundError,
  UploadFailedError,
  OperationNotSupportedError,
} from "@/errors";

export class LocalAdapter implements StorageAdapter {
  private config: LocalConfig;
  private rootDir: string;

  constructor(config: LocalConfig) {
    this.config = config;
    this.rootDir = config.directory;
    logger.debug("Local adapter initialized", { directory: config.directory });
  }

  private resolvePath(filePath: string): string {
    const normalized = normalizePath(filePath);
    return join(this.rootDir, normalized);
  }

  async upload(options: UploadOptions): Promise<UploadResult> {
    const filePath = this.resolvePath(options.path);
    const contentType = options.contentType || resolveMimeType(options.path);

    try {
      await mkdir(dirname(filePath), { recursive: true });

      if (options.file instanceof Readable) {
        const writeStream = createWriteStream(filePath);
        await pipeline(options.file, writeStream);
      } else {
        const buffer = await fileInputToBuffer(options.file);
        await writeFile(filePath, buffer);
      }

      const stats = await stat(filePath);
      const url = await this.getUrl(options.path);

      logger.debug("Upload successful", { path: filePath });

      return {
        path: normalizePath(options.path),
        url,
        size: stats.size,
        contentType,
      };
    } catch (error) {
      if (error instanceof UploadFailedError) throw error;
      throw new UploadFailedError(options.path, error as Error);
    }
  }

  async delete(path: string): Promise<void> {
    const filePath = this.resolvePath(path);

    try {
      await unlink(filePath);
      logger.debug("Delete successful", { path: filePath });
    } catch (error: any) {
      if (error?.code === "ENOENT") {
        throw new FileNotFoundError(path);
      }
      if (error?.code === "EACCES" || error?.code === "EPERM") {
        throw new ProviderError(
          `Permission denied deleting file: ${path}`,
          "local",
          error,
        );
      }
      throw new ProviderError(
        `Failed to delete file: ${path}`,
        "local",
        error,
      );
    }
  }

  async download(path: string): Promise<DownloadResult> {
    const filePath = this.resolvePath(path);

    try {
      const stats = await stat(filePath);
      const body = createReadStream(filePath);
      const contentType = resolveMimeType(path);

      return {
        body,
        contentType,
        size: stats.size,
      };
    } catch (error: any) {
      if (error?.code === "ENOENT") {
        throw new FileNotFoundError(path);
      }
      if (error?.code === "EACCES" || error?.code === "EPERM") {
        throw new ProviderError(
          `Permission denied reading file: ${path}`,
          "local",
          error,
        );
      }
      throw new ProviderError(
        `Failed to download file: ${path}`,
        "local",
        error,
      );
    }
  }

  async exists(path: string): Promise<boolean> {
    try {
      await access(this.resolvePath(path));
      return true;
    } catch {
      return false;
    }
  }

  async getUrl(path: string): Promise<string> {
    const normalized = normalizePath(path);

    if (this.config.domain) {
      return `${this.config.domain.replace(/\/+$/, "")}/${normalized}`;
    }

    if (this.config.baseUrl) {
      return `${this.config.baseUrl.replace(/\/+$/, "")}/${normalized}`;
    }

    return this.resolvePath(path);
  }

  async list(options?: ListOptions): Promise<ListResult> {
    const prefix = options?.prefix ? normalizePath(options.prefix) : "";
    const searchDir = prefix ? join(this.rootDir, prefix) : this.rootDir;
    const maxKeys = options?.maxKeys ?? 1000;

    try {
      const files = await this.walkDirectory(searchDir);
      const fileInfos = await Promise.all(
        files.slice(0, maxKeys).map(async (fp) => {
          const stats = await stat(fp);
          const relativePath = relative(this.rootDir, fp).replace(/\\/g, "/");
          return {
            path: relativePath,
            size: stats.size,
            lastModified: stats.mtime,
            contentType: resolveMimeType(fp),
          };
        }),
      );

      return {
        files: fileInfos,
        isTruncated: files.length > maxKeys,
      };
    } catch (error: any) {
      if (error?.code === "ENOENT") {
        return { files: [], isTruncated: false };
      }
      throw new ProviderError(
        `Failed to list files in: ${prefix || this.rootDir}`,
        "local",
        error,
      );
    }
  }

  async getSignedUrl(_path: string, _options: SignedUrlOptions): Promise<string> {
    throw new OperationNotSupportedError("getSignedUrl", "local");
  }

  async createUploadUrl(_options: UploadUrlOptions): Promise<string> {
    throw new OperationNotSupportedError("createUploadUrl", "local");
  }

  private async walkDirectory(dir: string): Promise<string[]> {
    const results: string[] = [];
    let entries;

    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return results;
    }

    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        results.push(...(await this.walkDirectory(fullPath)));
      } else {
        results.push(fullPath);
      }
    }

    return results;
  }
}
