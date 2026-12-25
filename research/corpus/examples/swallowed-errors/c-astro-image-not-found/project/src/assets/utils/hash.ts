// Stub: node.ts re-exports these two; nothing here calls them.
export const propsToFilename = (filePath: string, _transform: unknown, hash: string): string =>
	`${filePath}_${hash}`;
export const hashTransform = (transform: unknown): string => JSON.stringify(transform);
