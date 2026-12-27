// Copied from https://github.com/excalidraw/excalidraw/blob/4c00f31ddcc20086bac1020428819fe0b9a30bce/packages/excalidraw/components/App.viewport.ts (MIT).
// The type is written out in place of its import. `calls` is ours.

type SetViewportRect = { x: number; y: number; width?: number; height?: number };

const isSetViewportRect = (target: unknown): target is SetViewportRect => {
  if (!target || typeof target !== "object" || Array.isArray(target)) {
    return false;
  }

  const rect = target as Partial<SetViewportRect>;
  return (
    typeof rect.x === "number" &&
    typeof rect.y === "number" &&
    (rect.width == null || typeof rect.width === "number") &&
    (rect.height == null || typeof rect.height === "number")
  );
};

export const calls = {
  "no size": () => isSetViewportRect({ x: 0, y: 0 }),
  "a null size": () => isSetViewportRect({ x: 0, y: 0, width: null, height: null }),
  "a size": () => isSetViewportRect({ x: 0, y: 0, width: 0, height: 10 }),
};
