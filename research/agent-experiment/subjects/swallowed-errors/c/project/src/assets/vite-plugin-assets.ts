// From withastro/astro, packages/astro/src/assets/vite-plugin-assets.ts (MIT, see LICENSE).

import { AstroError, AstroErrorData } from "../core/errors/index.js";
import { emitImageMetadata } from "./utils/node.js";

type FileEmitter = NonNullable<Parameters<typeof emitImageMetadata>[1]>;

/** Runs for every image the site imports. */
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
