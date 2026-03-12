import type { OneBucketConfig } from "@/types";
import { InvalidConfigError } from "@/errors";

export function validateConfig(config: OneBucketConfig): void {
  if (!config || typeof config !== "object") {
    throw new InvalidConfigError("Config must be a non-null object");
  }

  if (!config.provider) {
    throw new InvalidConfigError(
      'Missing "provider" in config. Supported providers: s3, r2, cloudinary, local',
    );
  }

  switch (config.provider) {
    case "s3":
      requireFields(config, ["bucket", "region"], "s3");
      validateCredentials(config.credentials, "s3");
      break;

    case "r2":
      requireFields(config, ["bucket", "accountId"], "r2");
      validateCredentials(config.credentials, "r2");
      break;

    case "cloudinary":
      requireFields(config, ["cloudName", "apiKey", "apiSecret"], "cloudinary");
      break;

    case "local":
      requireFields(config, ["directory"], "local");
      break;

    default:
      throw new InvalidConfigError(
        `Unknown provider: "${(config as any).provider}". Supported providers: s3, r2, cloudinary, local`,
      );
  }
}

function requireFields(
  config: Record<string, any>,
  fields: string[],
  provider: string,
): void {
  for (const field of fields) {
    if (!config[field] && config[field] !== 0) {
      throw new InvalidConfigError(
        `Missing required field "${field}" for provider "${provider}"`,
      );
    }
  }
}

function validateCredentials(
  credentials: { accessKey?: string; secretKey?: string } | undefined,
  provider: string,
): void {
  if (!credentials || typeof credentials !== "object") {
    throw new InvalidConfigError(
      `Missing "credentials" object for provider "${provider}". Expected { accessKey, secretKey }`,
    );
  }

  if (!credentials.accessKey) {
    throw new InvalidConfigError(
      `Missing "credentials.accessKey" for provider "${provider}"`,
    );
  }

  if (!credentials.secretKey) {
    throw new InvalidConfigError(
      `Missing "credentials.secretKey" for provider "${provider}"`,
    );
  }
}
