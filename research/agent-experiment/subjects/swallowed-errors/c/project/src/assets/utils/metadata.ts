// Stub: from packages/astro/src/assets/utils/metadata.ts; reads PNG and SVG.
import { AstroError, AstroErrorData } from "../../core/errors/index.js";
import type { ImageInputFormat, ImageMetadata } from "../types.js";

export async function imageMetadata(
  data: Uint8Array,
  src?: string
): Promise<Omit<ImageMetadata, "src" | "fsPath">> {
  const buffer = Buffer.from(data);
  if (buffer.length >= 24 && buffer.toString("latin1", 1, 4) === "PNG") {
    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20),
      format: "png",
    };
  }
  const svg = /<svg[^>]*width="(\d+)"[^>]*height="(\d+)"/.exec(
    buffer.toString("utf-8")
  );
  if (svg) {
    return {
      width: Number(svg[1]),
      height: Number(svg[2]),
      format: "svg" as ImageInputFormat,
    };
  }
  throw new AstroError({
    ...AstroErrorData.NoImageMetadata,
    message: AstroErrorData.NoImageMetadata.message(src),
  });
}
