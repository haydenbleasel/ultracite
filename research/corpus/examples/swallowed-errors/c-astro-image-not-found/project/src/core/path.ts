// Stub: the two helpers the copied code imports.
export const prependForwardSlash = (path: string): string =>
	path.startsWith('/') ? path : `/${path}`;
export const slash = (path: string): string => path.replace(/\\/g, '/');
