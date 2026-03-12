import { Inject } from "@nestjs/common";
import { OneBucketService } from "@/nestjs/onebucket.service";

export const InjectOneBucket = () => Inject(OneBucketService);
