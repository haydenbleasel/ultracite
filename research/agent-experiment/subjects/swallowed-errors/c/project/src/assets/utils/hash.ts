// Stub: from packages/astro/src/assets/utils/hash.ts.
export const propsToFilename = (
  filePath: string,
  _transform: unknown,
  hash: string
): string => `${filePath}_${hash}`;
export const hashTransform = (transform: unknown): string =>
  JSON.stringify(transform);
