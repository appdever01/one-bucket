import mimeTypes from "mime-types";

export function resolveMimeType(filePath: string): string {
  return mimeTypes.lookup(filePath) || "application/octet-stream";
}

export function resolveExtension(mimeType: string): string | false {
  return mimeTypes.extension(mimeType);
}
