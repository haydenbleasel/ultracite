import fs from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";

// Every read holds a file descriptor, and the bundler requests all images at once.
// Kept well below the lowest common limit (256) to leave room for the rest of the build.
const MAX_CONCURRENT_READS = 32;

const RETRY_DELAY_MS = 50;
const RETRY_TIMEOUT_MS = 60_000;

let activeReads = 0;
const waitingReads: (() => void)[] = [];

function isOutOfFileDescriptors(error: unknown): boolean {
  const { code } = error as NodeJS.ErrnoException;
  return code === "EMFILE" || code === "ENFILE";
}

/**
 * Other parts of the build, or other processes, can still use up the descriptors, so wait for some to be released.
 */
async function readWithRetry(
  url: URL,
  giveUpAt = Date.now() + RETRY_TIMEOUT_MS
): Promise<Buffer> {
  try {
    return await fs.readFile(url);
  } catch (error) {
    if (!isOutOfFileDescriptors(error) || Date.now() >= giveUpAt) {
      throw error;
    }
  }
  await sleep(RETRY_DELAY_MS);
  return readWithRetry(url, giveUpAt);
}

/**
 * Reads an image file without exhausting the available file descriptors, however many images are requested at once.
 */
export async function readImage(url: URL): Promise<Buffer> {
  if (activeReads < MAX_CONCURRENT_READS) {
    activeReads += 1;
  } else {
    // The read that finishes hands its slot over, so `activeReads` stays the same.
    await new Promise<void>((resolve) => {
      waitingReads.push(resolve);
    });
  }

  try {
    return await readWithRetry(url);
  } finally {
    const startNext = waitingReads.shift();
    if (startNext) {
      startNext();
    } else {
      activeReads -= 1;
    }
  }
}
