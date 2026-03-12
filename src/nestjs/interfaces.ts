import type { ModuleMetadata, Type } from "@nestjs/common/interfaces";
import type { OneBucketConfig } from "@/types";

export type OneBucketModuleOptions = OneBucketConfig;

export interface OneBucketOptionsFactory {
  createOneBucketOptions():
    | Promise<OneBucketModuleOptions>
    | OneBucketModuleOptions;
}

export interface OneBucketModuleAsyncOptions
  extends Pick<ModuleMetadata, "imports"> {
  useExisting?: Type<OneBucketOptionsFactory>;
  useClass?: Type<OneBucketOptionsFactory>;
  useFactory?: (
    ...args: any[]
  ) => Promise<OneBucketModuleOptions> | OneBucketModuleOptions;
  inject?: any[];
}
