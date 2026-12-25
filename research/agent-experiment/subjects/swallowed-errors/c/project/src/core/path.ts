// Stub: from packages/astro/src/core/path.ts.
export const prependForwardSlash = (path: string): string =>
  path.startsWith("/") ? path : `/${path}`;
export const slash = (path: string): string => path.replaceAll("\\", "/");
