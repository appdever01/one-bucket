export function normalizePath(filePath: string): string {
  return filePath.replace(/^\/+/, "").replace(/\/+/g, "/");
}

export function joinPath(...parts: string[]): string {
  return normalizePath(parts.filter(Boolean).join("/"));
}

export function getDirectory(filePath: string): string {
  const parts = filePath.split("/");
  parts.pop();
  return parts.join("/");
}

export function getFilename(filePath: string): string {
  return filePath.split("/").pop() || filePath;
}
