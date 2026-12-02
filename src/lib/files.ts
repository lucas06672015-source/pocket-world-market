export const MAX_FILE_BYTES = 500 * 1024 * 1024;

export function fileContentType(name: string, suppliedType: string): string {
  if (name.toLowerCase().endsWith(".apk")) {
    return "application/vnd.android.package-archive";
  }
  return suppliedType === "" ? "application/octet-stream" : suppliedType;
}

export function isAndroidPackage(name: string): boolean {
  return name.toLowerCase().endsWith(".apk");
}

export function safeFileName(name: string): string {
  return name.replaceAll(/[^a-zA-Z0-9._-]/gu, "_");
}