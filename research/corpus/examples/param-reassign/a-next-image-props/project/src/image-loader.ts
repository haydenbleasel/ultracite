// Adapted from vercel/next.js packages/next/src/shared/lib/image-loader.ts at commit d7a18cc148421523df9bfdde55e22215989260b7
// (MIT; LICENSE.md in this folder): https://github.com/vercel/next.js/blob/d7a18cc148421523df9bfdde55e22215989260b7/packages/next/src/shared/lib/image-loader.ts#L1

import type { ImageLoaderPropsWithConfig } from './image-config'

function defaultLoader({
  config,
  src,
  width,
  quality,
}: ImageLoaderPropsWithConfig): string {
  const wanted = quality || 75
  const q = config.qualities?.length
    ? config.qualities.reduce((prev, cur) =>
        Math.abs(cur - wanted) < Math.abs(prev - wanted) ? cur : prev
      )
    : wanted

  return `${config.path}?url=${encodeURIComponent(src)}&w=${width}&q=${q}`
}

// We use this to determine if the import is the default loader
// or a custom loader defined by the user in next.config.js
defaultLoader.__next_img_default = true

export default defaultLoader
