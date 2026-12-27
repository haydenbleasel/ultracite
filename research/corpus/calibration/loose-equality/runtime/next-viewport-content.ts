// Copied from https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/lib/metadata/metadata-elements.tsx (MIT).
// The whole block that builds the viewport tag, returning the text instead of an element, with the
// type from types/extra-types.ts. `calls` is ours. The first passes what createDefaultViewport() in
// default-metadata.tsx returns for a page that sets no viewport.

type ViewportLayout = {
  width?: string | number | undefined
  height?: string | number | undefined
  initialScale?: number | undefined
  minimumScale?: number | undefined
  maximumScale?: number | undefined
  userScalable?: boolean | undefined
  viewportFit?: 'auto' | 'cover' | 'contain' | undefined
  interactiveWidget?:
    | 'resizes-visual'
    | 'resizes-content'
    | 'overlays-content'
    | undefined
}

const viewportContent = (viewport: ViewportLayout) => {
  const viewportParts: string[] = []
  if (viewport.width != null) {
    viewportParts.push(`width=${viewport.width}`)
  }
  if (viewport.height != null) {
    viewportParts.push(`height=${viewport.height}`)
  }
  if (viewport.initialScale != null) {
    viewportParts.push(`initial-scale=${viewport.initialScale}`)
  }
  if (viewport.minimumScale != null) {
    viewportParts.push(`minimum-scale=${viewport.minimumScale}`)
  }
  if (viewport.maximumScale != null) {
    viewportParts.push(`maximum-scale=${viewport.maximumScale}`)
  }
  if (viewport.userScalable != null) {
    viewportParts.push(`user-scalable=${viewport.userScalable ? 'yes' : 'no'}`)
  }
  if (viewport.viewportFit) {
    viewportParts.push(`viewport-fit=${viewport.viewportFit}`)
  }
  if (viewport.interactiveWidget) {
    viewportParts.push(`interactive-widget=${viewport.interactiveWidget}`)
  }
  return viewportParts.join(', ')
}

export const calls = {
  "a page that sets nothing": () =>
    viewportContent({ width: 'device-width', initialScale: 1 }),
  'a scale of 0': () => viewportContent({ width: 'device-width', initialScale: 0 }),
}
