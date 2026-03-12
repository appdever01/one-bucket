export class OneBucketError extends Error {
  public readonly code: string;

  constructor(message: string, code: string = "ONEBUCKET_ERROR") {
    super(message);
    this.name = "OneBucketError";
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ProviderError extends OneBucketError {
  public readonly provider: string;

  constructor(message: string, provider: string, cause?: Error) {
    super(
      cause
        ? `[${provider}] ${message}: ${cause.message}`
        : `[${provider}] ${message}`,
      "PROVIDER_ERROR",
    );
    this.name = "ProviderError";
    this.provider = provider;
    if (cause) this.cause = cause;
  }
}

export class FileNotFoundError extends OneBucketError {
  public readonly filePath: string;

  constructor(filePath: string) {
    super(`File not found: ${filePath}`, "FILE_NOT_FOUND");
    this.name = "FileNotFoundError";
    this.filePath = filePath;
  }
}

export class UploadFailedError extends OneBucketError {
  public readonly filePath: string;

  constructor(filePath: string, cause?: Error) {
    super(
      cause
        ? `Upload failed for "${filePath}": ${cause.message}`
        : `Upload failed for "${filePath}"`,
      "UPLOAD_FAILED",
    );
    this.name = "UploadFailedError";
    this.filePath = filePath;
    if (cause) this.cause = cause;
  }
}

export class InvalidConfigError extends OneBucketError {
  constructor(message: string) {
    super(message, "INVALID_CONFIG");
    this.name = "InvalidConfigError";
  }
}

export class OperationNotSupportedError extends OneBucketError {
  public readonly operation: string;
  public readonly provider: string;

  constructor(operation: string, provider: string) {
    super(
      `Operation "${operation}" is not supported by the "${provider}" provider`,
      "OPERATION_NOT_SUPPORTED",
    );
    this.name = "OperationNotSupportedError";
    this.operation = operation;
    this.provider = provider;
  }
}
