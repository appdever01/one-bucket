import { DynamicModule, Module, Provider } from "@nestjs/common";
import { ONEBUCKET_MODULE_OPTIONS } from "@/nestjs/constants";
import { OneBucketService } from "@/nestjs/onebucket.service";
import { OneBucket } from "@/core/onebucket";
import type {
  OneBucketModuleOptions,
  OneBucketModuleAsyncOptions,
  OneBucketOptionsFactory,
} from "@/nestjs/interfaces";
import type { OneBucketConfig } from "@/types";

@Module({})
export class OneBucketModule {
  static forRoot(options: OneBucketModuleOptions): DynamicModule {
    const serviceProvider: Provider = {
      provide: OneBucketService,
      useFactory: () => OneBucketService.create(options as OneBucketConfig),
    };

    return {
      module: OneBucketModule,
      global: true,
      providers: [
        { provide: ONEBUCKET_MODULE_OPTIONS, useValue: options },
        serviceProvider,
      ],
      exports: [OneBucketService],
    };
  }

  static forRootAsync(options: OneBucketModuleAsyncOptions): DynamicModule {
    const serviceProvider: Provider = {
      provide: OneBucketService,
      useFactory: (config: OneBucketConfig) => OneBucketService.create(config),
      inject: [ONEBUCKET_MODULE_OPTIONS],
    };

    return {
      module: OneBucketModule,
      global: true,
      imports: options.imports || [],
      providers: [
        ...this.createAsyncProviders(options),
        serviceProvider,
      ],
      exports: [OneBucketService],
    };
  }

  private static createAsyncProviders(
    options: OneBucketModuleAsyncOptions,
  ): Provider[] {
    if (options.useFactory) {
      return [
        {
          provide: ONEBUCKET_MODULE_OPTIONS,
          useFactory: options.useFactory,
          inject: options.inject || [],
        },
      ];
    }

    const useClass = options.useClass || options.useExisting;

    if (!useClass) {
      throw new Error(
        "OneBucketModule.forRootAsync() requires useFactory, useClass, or useExisting",
      );
    }

    return [
      {
        provide: ONEBUCKET_MODULE_OPTIONS,
        useFactory: async (factory: OneBucketOptionsFactory) =>
          factory.createOneBucketOptions(),
        inject: [useClass],
      },
      ...(options.useClass
        ? [{ provide: options.useClass, useClass: options.useClass }]
        : []),
    ];
  }
}
