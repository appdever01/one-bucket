import type { Readable } from "node:stream";

export type Provider = "s3" | "r2" | "cloudinary" | "local";

export interface EncryptionConfig {
  enabled: boolean;
  type: "AES256" | "aws:kms";
  kmsKeyId?: string;
}

export interface BaseConfig {
  domain?: string;
  debug?: boolean;
}

export interface S3Config extends BaseConfig {
  provider: "s3";
  bucket: string;
  region: string;
  credentials: {
    accessKey: string;
    secretKey: string;
  };
  endpoint?: string;
  forcePathStyle?: boolean;
  encryption?: EncryptionConfig;
}

export interface R2Config extends BaseConfig {
  provider: "r2";
  bucket: string;
  accountId: string;
  credentials: {
    accessKey: string;
    secretKey: string;
  };
}

export interface CloudinaryConfig extends BaseConfig {
  provider: "cloudinary";
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder?: string;
}

export interface LocalConfig extends BaseConfig {
  provider: "local";
  directory: string;
  baseUrl?: string;
}

export type OneBucketConfig = S3Config | R2Config | CloudinaryConfig | LocalConfig;

export type FileInput = Buffer | Readable | string;

export interface UploadOptions {
  file: FileInput;
  path: string;
  contentType?: string;
  metadata?: Record<string, string>;
}

export interface UploadResult {
  path: string;
  url: string;
  size?: number;
  contentType?: string;
}

export interface DownloadResult {
  body: Buffer | Readable;
  contentType?: string;
  size?: number;
}

export interface FileInfo {
  path: string;
  size?: number;
  lastModified?: Date;
  contentType?: string;
}

export interface ListOptions {
  prefix?: string;
  cursor?: string;
  maxKeys?: number;
}

export interface ListResult {
  files: FileInfo[];
  cursor?: string;
  isTruncated: boolean;
}

export interface SignedUrlOptions {
  expiresIn: number;
}

export interface UploadUrlOptions {
  path: string;
  expiresIn?: number;
  contentType?: string;
}

export interface StorageAdapter {
  upload(options: UploadOptions): Promise<UploadResult>;
  delete(path: string): Promise<void>;
  download(path: string): Promise<DownloadResult>;
  exists(path: string): Promise<boolean>;
  getUrl(path: string): Promise<string>;
  list(options?: ListOptions): Promise<ListResult>;
  getSignedUrl(path: string, options: SignedUrlOptions): Promise<string>;
  createUploadUrl(options: UploadUrlOptions): Promise<string>;
}

export interface MigrateOptions {
  prefix?: string;
  concurrency?: number;
  overwrite?: boolean;
  dryRun?: boolean;
  onProgress?: (progress: MigrateProgress) => void;
  onError?: (error: MigrateFileError) => "skip" | "abort";
}

export interface MigrateProgress {
  total: number;
  completed: number;
  failed: number;
  skipped: number;
  currentFile: string;
}

export interface MigrateFileError {
  path: string;
  error: Error;
}

export interface MigrateResult {
  total: number;
  completed: number;
  failed: number;
  skipped: number;
  files: MigratedFile[];
  errors: MigrateFileError[];
  dryRun: boolean;
}

export interface MigratedFile {
  path: string;
  size?: number;
}
