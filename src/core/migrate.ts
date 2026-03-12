import type { OneBucket } from "@/core/onebucket";
import type {
  MigrateOptions,
  MigrateProgress,
  MigrateResult,
  MigrateFileError,
  MigratedFile,
  FileInfo,
} from "@/types";
import { OneBucketError } from "@/errors";
import { logger } from "@/utils";

const DEFAULT_CONCURRENCY = 5;

async function collectFiles(
  source: OneBucket,
  prefix?: string,
): Promise<FileInfo[]> {
  const allFiles: FileInfo[] = [];
  let cursor: string | undefined;

  do {
    const result = await source.list({ prefix, cursor, maxKeys: 1000 });
    allFiles.push(...result.files);
    cursor = result.isTruncated ? result.cursor : undefined;
  } while (cursor);

  return allFiles;
}

async function runBatch<T>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<void>,
): Promise<void> {
  let index = 0;

  async function next(): Promise<void> {
    while (index < items.length) {
      const current = index++;
      await fn(items[current]);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => next(),
  );
  await Promise.all(workers);
}

export async function migrate(
  source: OneBucket,
  target: OneBucket,
  options: MigrateOptions = {},
): Promise<MigrateResult> {
  if (!source || !target) {
    throw new OneBucketError(
      "Both source and target OneBucket instances are required for migration",
      "INVALID_INPUT",
    );
  }

  const {
    prefix,
    concurrency = DEFAULT_CONCURRENCY,
    overwrite = false,
    dryRun = false,
    onProgress,
    onError,
  } = options;

  logger.debug("Starting migration", {
    from: source.provider,
    to: target.provider,
    prefix,
    concurrency,
    overwrite,
    dryRun,
  });

  const files = await collectFiles(source, prefix);

  const progress: MigrateProgress = {
    total: files.length,
    completed: 0,
    failed: 0,
    skipped: 0,
    currentFile: "",
  };

  const migratedFiles: MigratedFile[] = [];
  const errors: MigrateFileError[] = [];
  let aborted = false;

  await runBatch(files, concurrency, async (file) => {
    if (aborted) return;

    progress.currentFile = file.path;

    if (!overwrite && !dryRun) {
      try {
        const exists = await target.exists(file.path);
        if (exists) {
          progress.skipped++;
          onProgress?.({ ...progress });
          logger.debug("Skipped (exists)", { path: file.path });
          return;
        }
      } catch {
        // existence check failed — proceed with upload
      }
    }

    if (dryRun) {
      progress.completed++;
      migratedFiles.push({ path: file.path, size: file.size });
      onProgress?.({ ...progress });
      return;
    }

    try {
      const { body, contentType } = await source.download(file.path);
      await target.upload({
        file: body,
        path: file.path,
        contentType: contentType || undefined,
      });

      progress.completed++;
      migratedFiles.push({ path: file.path, size: file.size });
      logger.debug("Migrated", { path: file.path });
    } catch (err) {
      const fileError: MigrateFileError = {
        path: file.path,
        error: err instanceof Error ? err : new Error(String(err)),
      };
      errors.push(fileError);

      const action = onError?.(fileError) ?? "skip";
      if (action === "abort") {
        aborted = true;
        return;
      }

      progress.failed++;
      logger.warn("Migration failed for file", {
        path: file.path,
        error: fileError.error.message,
      });
    }

    onProgress?.({ ...progress });
  });

  const result: MigrateResult = {
    total: files.length,
    completed: migratedFiles.length,
    failed: errors.length,
    skipped: progress.skipped,
    files: migratedFiles,
    errors,
    dryRun,
  };

  logger.debug("Migration complete", {
    total: result.total,
    completed: result.completed,
    failed: result.failed,
    skipped: result.skipped,
  });

  return result;
}
