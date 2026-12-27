export const saveOf = (
  options: { saveFileToDisk?: boolean } | undefined,
  fallback: boolean
): boolean => options?.saveFileToDisk || fallback;
