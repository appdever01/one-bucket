import type {
  OneBucketConfig,
  StorageAdapter,
  UploadOptions,
  UploadResult,
  DownloadResult,
  ListOptions,
  ListResult,
  SignedUrlOptions,
  UploadUrlOptions,
} from "@/types";
import { S3Adapter } from "@/providers/s3";
import { R2Adapter } from "@/providers/r2";
import { CloudinaryAdapter } from "@/providers/cloudinary";
import { LocalAdapter } from "@/providers/local";
import { InvalidConfigError, OneBucketError } from "@/errors";
import { logger } from "@/utils";
import { validateConfig } from "@/core/validate";

export class OneBucket implements StorageAdapter {
  private adapter: StorageAdapter;
  private config: OneBucketConfig;

  constructor(config: OneBucketConfig) {
    validateConfig(config);
    this.config = config;
    this.adapter = this.createAdapter(config);
    logger.debug("OneBucket initialized", { provider: config.provider });
  }

  private createAdapter(config: OneBucketConfig): StorageAdapter {
    switch (config.provider) {
      case "s3":
        return new S3Adapter(config);
      case "r2":
        return new R2Adapter(config);
      case "cloudinary":
        return new CloudinaryAdapter(config);
      case "local":
        return new LocalAdapter(config);
      default:
        throw new InvalidConfigError(
          `Unknown provider: "${(config as any).provider}". Supported providers: s3, r2, cloudinary, local`,
        );
    }
  }

  get provider(): string {
    return this.config.provider;
  }

  async upload(options: UploadOptions): Promise<UploadResult> {
    this.validatePath(options?.path, "upload");
    if (options.file == null) {
      throw new OneBucketError(
        'Missing "file" in upload options. Provide a Buffer, Readable stream, file path, or base64 string',
        "INVALID_INPUT",
      );
    }
    return this.adapter.upload(options);
  }

  async delete(path: string): Promise<void> {
    this.validatePath(path, "delete");
    return this.adapter.delete(path);
  }

  async download(path: string): Promise<DownloadResult> {
    this.validatePath(path, "download");
    return this.adapter.download(path);
  }

  async exists(path: string): Promise<boolean> {
    this.validatePath(path, "exists");
    return this.adapter.exists(path);
  }

  async getUrl(path: string): Promise<string> {
    this.validatePath(path, "getUrl");
    return this.adapter.getUrl(path);
  }

  async list(options?: ListOptions): Promise<ListResult> {
    return this.adapter.list(options);
  }

  async getSignedUrl(path: string, options: SignedUrlOptions): Promise<string> {
    this.validatePath(path, "getSignedUrl");
    if (!options || typeof options.expiresIn !== "number") {
      throw new OneBucketError(
        'Missing or invalid "expiresIn" in getSignedUrl options. Expected a number in seconds',
        "INVALID_INPUT",
      );
    }
    if (options.expiresIn <= 0) {
      throw new OneBucketError(
        '"expiresIn" must be a positive number in seconds',
        "INVALID_INPUT",
      );
    }
    return this.adapter.getSignedUrl(path, options);
  }

  async createUploadUrl(options: UploadUrlOptions): Promise<string> {
    this.validatePath(options?.path, "createUploadUrl");
    if (options.expiresIn !== undefined && options.expiresIn <= 0) {
      throw new OneBucketError(
        '"expiresIn" must be a positive number in seconds',
        "INVALID_INPUT",
      );
    }
    return this.adapter.createUploadUrl(options);
  }

  private validatePath(path: unknown, operation: string): void {
    if (!path || typeof path !== "string") {
      throw new OneBucketError(
        `Missing or invalid "path" for ${operation}(). Expected a non-empty string`,
        "INVALID_INPUT",
      );
    }
  }
}

export function createOneBucket(config: OneBucketConfig): OneBucket {
  return new OneBucket(config);
}
