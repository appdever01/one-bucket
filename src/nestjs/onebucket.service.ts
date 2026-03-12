import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { OneBucket } from "@/core/onebucket";
import type {
  OneBucketConfig,
  UploadOptions,
  UploadResult,
  DownloadResult,
  ListOptions,
  ListResult,
  SignedUrlOptions,
  UploadUrlOptions,
  StorageAdapter,
} from "@/types";

@Injectable()
export class OneBucketService implements StorageAdapter, OnModuleDestroy {
  private readonly instance: OneBucket;

  constructor(instance: OneBucket) {
    this.instance = instance;
  }

  static create(config: OneBucketConfig): OneBucketService {
    return new OneBucketService(new OneBucket(config));
  }

  get provider(): string {
    return this.instance.provider;
  }

  upload(options: UploadOptions): Promise<UploadResult> {
    return this.instance.upload(options);
  }

  delete(path: string): Promise<void> {
    return this.instance.delete(path);
  }

  download(path: string): Promise<DownloadResult> {
    return this.instance.download(path);
  }

  exists(path: string): Promise<boolean> {
    return this.instance.exists(path);
  }

  getUrl(path: string): Promise<string> {
    return this.instance.getUrl(path);
  }

  list(options?: ListOptions): Promise<ListResult> {
    return this.instance.list(options);
  }

  getSignedUrl(path: string, options: SignedUrlOptions): Promise<string> {
    return this.instance.getSignedUrl(path, options);
  }

  createUploadUrl(options: UploadUrlOptions): Promise<string> {
    return this.instance.createUploadUrl(options);
  }

  onModuleDestroy() {}
}
