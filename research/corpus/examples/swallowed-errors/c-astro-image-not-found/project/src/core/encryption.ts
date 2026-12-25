// Stub: the helper the copied code imports.
import { createHash } from 'node:crypto';

export const generateContentHash = async (data: ArrayBuffer): Promise<string> =>
	createHash('sha256').update(new Uint8Array(data)).digest('base64');
