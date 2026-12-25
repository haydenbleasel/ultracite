// Copied from withastro/astro packages/astro/src/assets/vite-plugin-assets.ts at commit 90c6ea4641e2ca9362c4ab0ea7a8590d07bd1868
// (MIT; LICENSE in this folder): https://github.com/withastro/astro/blob/90c6ea4641e2ca9362c4ab0ea7a8590d07bd1868/packages/astro/src/assets/vite-plugin-assets.ts#L361
// Cut to the lines of the image plugin's load handler that read an image, wrapped in a function so they stand alone.

import { AstroError, AstroErrorData } from '../core/errors/index.js';
import { emitImageMetadata } from './utils/node.js';

type FileEmitter = NonNullable<Parameters<typeof emitImageMetadata>[1]>;

/** Runs once for every image the site imports. The bundler starts them all at the same time. */
export async function loadImage(id: string, fileEmitter?: FileEmitter) {
	const imageMetadata = await emitImageMetadata(id, fileEmitter);

	if (!imageMetadata) {
		throw new AstroError({
			...AstroErrorData.ImageNotFound,
			message: AstroErrorData.ImageNotFound.message(id),
		});
	}

	return { code: `export default ${JSON.stringify(imageMetadata)}` };
}
