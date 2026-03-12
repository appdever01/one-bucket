import { v2 as cloudinarySdk } from "cloudinary";
import type {
  StorageAdapter,
  CloudinaryConfig,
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

type CloudinaryResourceType = "image" | "video" | "raw";

export class CloudinaryAdapter implements StorageAdapter {
  private cloudinary: typeof cloudinarySdk;
  private config: CloudinaryConfig;

  constructor(config: CloudinaryConfig) {
    this.config = config;
    this.cloudinary = cloudinarySdk;
    this.cloudinary.config({
      cloud_name: config.cloudName,
      api_key: config.apiKey,
      api_secret: config.apiSecret,
      secure: true,
    });
    logger.debug("Cloudinary adapter initialized", { cloudName: config.cloudName });
  }

  private getPublicId(filePath: string): string {
    const normalized = normalizePath(filePath);
    const withoutExt = normalized.replace(/\.[^/.]+$/, "");
    return this.config.folder
      ? `${this.config.folder}/${withoutExt}`
      : withoutExt;
  }

  private getResourceType(filePath: string): CloudinaryResourceType {
    const contentType = resolveMimeType(filePath);
    if (contentType.startsWith("image/")) return "image";
    if (contentType.startsWith("video/")) return "video";
    return "raw";
  }

  async upload(options: UploadOptions): Promise<UploadResult> {
    const publicId = this.getPublicId(options.path);
    const contentType = options.contentType || resolveMimeType(options.path);
    const resourceType = this.getResourceType(options.path);

    try {
      const buffer = await fileInputToBuffer(options.file);
      const base64 = `data:${contentType};base64,${buffer.toString("base64")}`;
      const result = await this.cloudinary.uploader.upload(base64, {
        public_id: publicId,
        resource_type: resourceType,
        overwrite: true,
      });

      logger.debug("Upload successful", { publicId });

      return {
        path: options.path,
        url: result.secure_url,
        size: result.bytes,
        contentType,
      };
    } catch (error) {
      throw new UploadFailedError(options.path, error as Error);
    }
  }

  async delete(path: string): Promise<void> {
    const publicId = this.getPublicId(path);
    const resourceType = this.getResourceType(path);

    try {
      await this.cloudinary.uploader.destroy(publicId, {
        invalidate: true,
        resource_type: resourceType,
      });
      logger.debug("Delete successful", { publicId });
    } catch (error) {
      throw new ProviderError(`Failed to delete: ${path}`, "cloudinary", error as Error);
    }
  }

  async download(path: string): Promise<DownloadResult> {
    const publicId = this.getPublicId(path);
    const resourceType = this.getResourceType(path);

    const url = this.cloudinary.url(publicId, {
      secure: true,
      resource_type: resourceType,
    });

    try {
      const response = await fetch(url);

      if (!response.ok) {
        throw new FileNotFoundError(path);
      }

      const arrayBuffer = await response.arrayBuffer();
      const body = Buffer.from(arrayBuffer);

      return {
        body,
        contentType: response.headers.get("content-type") || undefined,
        size: body.length,
      };
    } catch (error) {
      if (error instanceof FileNotFoundError) throw error;
      throw new ProviderError(`Failed to download: ${path}`, "cloudinary", error as Error);
    }
  }

  async exists(path: string): Promise<boolean> {
    const publicId = this.getPublicId(path);
    const resourceType = this.getResourceType(path);

    try {
      await this.cloudinary.api.resource(publicId, { resource_type: resourceType });
      return true;
    } catch {
      return false;
    }
  }

  async getUrl(path: string): Promise<string> {
    const publicId = this.getPublicId(path);
    const resourceType = this.getResourceType(path);

    if (this.config.domain) {
      const normalized = normalizePath(path);
      return `${this.config.domain.replace(/\/+$/, "")}/${normalized}`;
    }

    return this.cloudinary.url(publicId, {
      secure: true,
      resource_type: resourceType,
    });
  }

  async list(options?: ListOptions): Promise<ListResult> {
    try {
      const prefix = options?.prefix
        ? this.config.folder
          ? `${this.config.folder}/${normalizePath(options.prefix)}`
          : normalizePath(options.prefix)
        : this.config.folder || "";

      const resourceTypes: CloudinaryResourceType[] = ["image", "video", "raw"];
      const allFiles: ListResult["files"] = [];
      let lastCursor: string | undefined;

      for (const rt of resourceTypes) {
        const result = await this.cloudinary.api.resources({
          type: "upload",
          resource_type: rt,
          prefix,
          max_results: options?.maxKeys ?? 500,
          next_cursor: options?.cursor,
        });

        allFiles.push(
          ...result.resources.map((r: any) => ({
            path: r.public_id,
            size: r.bytes,
            lastModified: new Date(r.created_at),
            contentType: `${r.resource_type}/${r.format}`,
          })),
        );

        if (result.next_cursor) {
          lastCursor = result.next_cursor;
        }
      }

      return {
        files: allFiles,
        cursor: lastCursor,
        isTruncated: !!lastCursor,
      };
    } catch (error) {
      throw new ProviderError("Failed to list files", "cloudinary", error as Error);
    }
  }

  async getSignedUrl(path: string, options: SignedUrlOptions): Promise<string> {
    const publicId = this.getPublicId(path);
    const resourceType = this.getResourceType(path);

    try {
      const timestamp = Math.floor(Date.now() / 1000) + options.expiresIn;

      return this.cloudinary.utils.private_download_url(publicId, "", {
        expires_at: timestamp,
        resource_type: resourceType,
      });
    } catch (error) {
      throw new ProviderError(
        `Failed to generate signed URL: ${path}`,
        "cloudinary",
        error as Error,
      );
    }
  }

  async createUploadUrl(_options: UploadUrlOptions): Promise<string> {
    throw new OperationNotSupportedError("createUploadUrl", "cloudinary");
  }
}
