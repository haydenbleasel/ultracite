// Stub: from packages/astro/src/assets/types.ts.
export type ImageInputFormat = "jpeg" | "jpg" | "png" | "svg";

export interface ImageMetadata {
  src: string;
  width: number;
  height: number;
  format: ImageInputFormat;
  orientation?: number;
  /** @internal */
  fsPath: string;
}
