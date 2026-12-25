// From withastro/astro, packages/astro/src/assets/utils/node.ts (MIT, see LICENSE).

import fs from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

import type { Rolldown } from "vite";

import { generateContentHash } from "../../core/encryption.js";
import { prependForwardSlash, slash } from "../../core/path.js";
import type { ImageMetadata } from "../types.js";
import { imageMetadata } from "./metadata.js";

export { hashTransform, propsToFilename } from "./hash.js";

type FileEmitter = (
  opts: Parameters<Rolldown.PluginContext["emitFile"]>[0]
) => string;
type ImageMetadataWithContents = ImageMetadata & { contents?: Buffer };

interface SvgCacheKey {
  hash: string;
}

// Global cache for SVG content deduplication
const svgContentCache = new WeakMap<
  SvgCacheKey,
  { handle: string; filename: string }
>();

const keyRegistry = new Map<string, SvgCacheKey>();

function keyFor(hash: string): SvgCacheKey {
  let key = keyRegistry.get(hash);
  if (!key) {
    key = { hash };
    keyRegistry.set(hash, key);
  }
  return key;
}

/**
 * Handles SVG deduplication by checking if the content already exists in cache.
 */
async function handleSvgDeduplication(
  fileData: Buffer,
  filename: string,
  fileEmitter: FileEmitter
): Promise<string> {
  const contentHash = await generateContentHash(fileData.buffer as ArrayBuffer);
  const key = keyFor(contentHash);
  const existing = svgContentCache.get(key);

  if (existing) {
    // Emit file again with the same filename to get a new handle
    // This ensures Rolldown knows about this handle while maintaining deduplication on disk
    const handle = fileEmitter({
      name: existing.filename,
      source: fileData,
      type: "asset",
    });
    return handle;
  }
  // First time seeing this SVG content - emit it
  const handle = fileEmitter({
    name: filename,
    source: fileData,
    type: "asset",
  });
  svgContentCache.set(key, { handle, filename });
  return handle;
}

// Every read holds a file descriptor, so reading all of a large site's images at once can use up the process's limit.
const MAX_CONCURRENT_READS = 64;

// The rest of the build opens files too, so a read can still find no descriptor free and have to wait for one.
const DESCRIPTOR_RETRY_MS = 50;
const DESCRIPTOR_TIMEOUT_MS = 60_000;

let activeReads = 0;
const waitingReads: (() => void)[] = [];

function hasErrorCode(error: unknown, ...codes: string[]): boolean {
  const { code } = error as NodeJS.ErrnoException;
  return code !== undefined && codes.includes(code);
}

async function readWhenDescriptorFree(
  url: URL,
  deadline = Date.now() + DESCRIPTOR_TIMEOUT_MS
): Promise<Buffer> {
  try {
    return await fs.readFile(url);
  } catch (error) {
    if (!hasErrorCode(error, "EMFILE", "ENFILE") || Date.now() >= deadline) {
      throw error;
    }
  }
  await sleep(DESCRIPTOR_RETRY_MS);
  return readWhenDescriptorFree(url, deadline);
}

async function readImageFile(url: URL): Promise<Buffer> {
  if (activeReads < MAX_CONCURRENT_READS) {
    activeReads += 1;
  } else {
    await new Promise<void>((resolve) => {
      waitingReads.push(resolve);
    });
  }

  try {
    return await readWhenDescriptorFree(url);
  } finally {
    // A waiting read takes over this one's place, so the count only drops when none are left.
    const startNext = waitingReads.pop();
    if (startNext) {
      startNext();
    } else {
      activeReads -= 1;
    }
  }
}

/**
 * Processes an image file and emits its metadata and optionally its contents. This function supports both build and development modes.
 *
 * @param {string | undefined} id - The identifier or path of the image file to process. If undefined, the function returns immediately.
 * @param {FileEmitter | undefined} [fileEmitter] - Function for emitting files during the build process. May throw in certain scenarios.
 * @return {Promise<ImageMetadataWithContents | undefined>} Resolves to metadata with optional image contents or `undefined` if the file doesn't exist. Rejects if the file exists but can't be read.
 */
export async function emitImageMetadata(
  id: string | undefined,
  fileEmitter?: FileEmitter
): Promise<ImageMetadataWithContents | undefined> {
  if (!id) {
    return undefined;
  }

  const url = pathToFileURL(id);
  let fileData: Buffer;
  try {
    fileData = await readImageFile(url);
  } catch (error) {
    if (hasErrorCode(error, "ENOENT", "ENOTDIR")) {
      return undefined;
    }
    throw error;
  }

  const fileMetadata = await imageMetadata(fileData, id);

  const emittedImage: Omit<ImageMetadataWithContents, "fsPath"> = {
    src: "",
    ...fileMetadata,
  };

  // Private for now, we generally don't want users to rely on filesystem paths, but we need it so that we can maybe remove the original asset from the build if it's unused.
  Object.defineProperty(emittedImage, "fsPath", {
    enumerable: false,
    writable: false,
    value: fileURLToNormalizedPath(url),
  });

  // Build
  let isBuild = typeof fileEmitter === "function";
  if (isBuild) {
    const pathname = decodeURI(url.pathname);
    const filename = path.basename(
      pathname,
      `${path.extname(pathname)}.${fileMetadata.format}`
    );

    try {
      let handle: string;

      if (fileMetadata.format === "svg") {
        // check if this content already exists
        handle = await handleSvgDeduplication(fileData, filename, fileEmitter!);
      } else {
        // Non-SVG assets: emit normally
        handle = fileEmitter!({
          name: filename,
          source: fileData,
          type: "asset",
        });
      }

      emittedImage.src = `__ASTRO_ASSET_IMAGE__${handle}__`;
    } catch {
      isBuild = false;
    }
  }

  if (!isBuild) {
    // Pass the original file information through query params so we don't have to load the file twice
    url.searchParams.append("origWidth", fileMetadata.width.toString());
    url.searchParams.append("origHeight", fileMetadata.height.toString());
    url.searchParams.append("origFormat", fileMetadata.format);

    emittedImage.src = `/@fs${prependForwardSlash(fileURLToNormalizedPath(url))}`;
  }

  return emittedImage as ImageMetadataWithContents;
}

function fileURLToNormalizedPath(filePath: URL): string {
  // Uses `slash` instead of Vite's `normalizePath` to avoid CJS bundling issues.
  return slash(fileURLToPath(filePath) + filePath.search).replaceAll("\\", "/");
}
