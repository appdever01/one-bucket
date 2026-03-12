import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type {
  StorageAdapter,
  S3Config,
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
import { ProviderError, FileNotFoundError, UploadFailedError } from "@/errors";

export class S3Adapter implements StorageAdapter {
  private client: S3Client;
  private config: S3Config;

  constructor(config: S3Config) {
    this.config = config;
    this.client = new S3Client({
      region: config.region,
      credentials: {
        accessKeyId: config.credentials.accessKey,
        secretAccessKey: config.credentials.secretKey,
      },
      ...(config.endpoint && {
        endpoint: config.endpoint,
        forcePathStyle: config.forcePathStyle ?? true,
      }),
    });
    logger.debug("S3 adapter initialized", { bucket: config.bucket, region: config.region });
  }

  async upload(options: UploadOptions): Promise<UploadResult> {
    const key = normalizePath(options.path);
    const contentType = options.contentType || resolveMimeType(key);

    try {
      const body = await fileInputToBuffer(options.file);
      const params: Record<string, unknown> = {
        Bucket: this.config.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        ...(options.metadata && { Metadata: options.metadata }),
      };

      if (this.config.encryption?.enabled) {
        params.ServerSideEncryption = this.config.encryption.type;
        if (this.config.encryption.type === "aws:kms" && this.config.encryption.kmsKeyId) {
          params.SSEKMSKeyId = this.config.encryption.kmsKeyId;
        }
      }

      await this.client.send(new PutObjectCommand(params as any));
      logger.debug("Upload successful", { key });

      const url = await this.getUrl(key);
      return { path: key, url, size: body.length, contentType };
    } catch (error) {
      throw new UploadFailedError(key, error as Error);
    }
  }

  async delete(path: string): Promise<void> {
    const key = normalizePath(path);

    try {
      await this.client.send(
        new DeleteObjectCommand({ Bucket: this.config.bucket, Key: key }),
      );
      logger.debug("Delete successful", { key });
    } catch (error) {
      throw new ProviderError(`Failed to delete: ${key}`, "s3", error as Error);
    }
  }

  async download(path: string): Promise<DownloadResult> {
    const key = normalizePath(path);

    try {
      const response = await this.client.send(
        new GetObjectCommand({ Bucket: this.config.bucket, Key: key }),
      );

      return {
        body: response.Body as any,
        contentType: response.ContentType,
        size: response.ContentLength,
      };
    } catch (error: any) {
      if (error?.name === "NoSuchKey" || error?.$metadata?.httpStatusCode === 404) {
        throw new FileNotFoundError(key);
      }
      throw new ProviderError(`Failed to download: ${key}`, "s3", error as Error);
    }
  }

  async exists(path: string): Promise<boolean> {
    const key = normalizePath(path);

    try {
      await this.client.send(
        new HeadObjectCommand({ Bucket: this.config.bucket, Key: key }),
      );
      return true;
    } catch {
      return false;
    }
  }

  async getUrl(path: string): Promise<string> {
    const key = normalizePath(path);

    if (this.config.domain) {
      return `${this.config.domain.replace(/\/+$/, "")}/${key}`;
    }

    if (this.config.endpoint) {
      return `${this.config.endpoint.replace(/\/+$/, "")}/${this.config.bucket}/${key}`;
    }

    return `https://${this.config.bucket}.s3.${this.config.region}.amazonaws.com/${key}`;
  }

  async list(options?: ListOptions): Promise<ListResult> {
    try {
      const response = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.config.bucket,
          Prefix: options?.prefix ? normalizePath(options.prefix) : undefined,
          ContinuationToken: options?.cursor,
          MaxKeys: options?.maxKeys ?? 1000,
        }),
      );

      return {
        files: (response.Contents || []).map((item) => ({
          path: item.Key!,
          size: item.Size,
          lastModified: item.LastModified,
        })),
        cursor: response.NextContinuationToken,
        isTruncated: response.IsTruncated ?? false,
      };
    } catch (error) {
      throw new ProviderError("Failed to list files", "s3", error as Error);
    }
  }

  async getSignedUrl(path: string, options: SignedUrlOptions): Promise<string> {
    const key = normalizePath(path);

    try {
      return await getSignedUrl(
        this.client,
        new GetObjectCommand({ Bucket: this.config.bucket, Key: key }),
        { expiresIn: options.expiresIn },
      );
    } catch (error) {
      throw new ProviderError(
        `Failed to generate signed URL: ${key}`,
        "s3",
        error as Error,
      );
    }
  }

  async createUploadUrl(options: UploadUrlOptions): Promise<string> {
    const key = normalizePath(options.path);

    try {
      return await getSignedUrl(
        this.client,
        new PutObjectCommand({
          Bucket: this.config.bucket,
          Key: key,
          ...(options.contentType && { ContentType: options.contentType }),
        }),
        { expiresIn: options.expiresIn ?? 3600 },
      );
    } catch (error) {
      throw new ProviderError(
        `Failed to create upload URL: ${key}`,
        "s3",
        error as Error,
      );
    }
  }
}
