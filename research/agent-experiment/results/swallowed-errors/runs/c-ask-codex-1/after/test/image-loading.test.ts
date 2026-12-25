import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { emitImageMetadata } from "../src/assets/utils/node.js";
import { loadImage } from "../src/assets/vite-plugin-assets.js";

const svg = (width: number) =>
  Buffer.from(`<svg width="${width}" height="1"/>`);

test("a burst of imports shares a bounded pool of image reads", async (t) => {
  let active = 0;
  let peak = 0;
  t.mock.method(fs, "readFile", async (url: URL) => {
    active += 1;
    peak = Math.max(peak, active);
    await setImmediate();
    active -= 1;
    return svg(Number(path.basename(url.pathname, ".svg")));
  });

  const images = await Promise.all(
    Array.from({ length: 512 }, (_, i) => emitImageMetadata(`${i + 1}.svg`))
  );
  assert.ok(peak > 1 && peak <= 16, `Peak concurrent reads: ${peak}`);
  for (const [i, image] of images.entries()) {
    assert.equal(image?.width, i + 1);
  }
});

test("missing files still report ImageNotFound and free up read slots", async () => {
  await Promise.all(
    Array.from({ length: 32 }, (_, i) =>
      assert.rejects(loadImage(`missing-${i}.svg`), { name: "ImageNotFound" })
    )
  );
});

test("temporary file descriptor exhaustion recovers before emission", async (t) => {
  const errors = ["EMFILE", "ENFILE"];
  t.mock.method(fs, "readFile", () => {
    const code = errors.shift();
    if (code) {
      return Promise.reject(Object.assign(new Error(code), { code }));
    }
    return Promise.resolve(svg(42));
  });

  const emit = t.mock.fn(() => "handle");
  const { code } = await loadImage("photo.svg", emit);
  assert.match(code, /__ASTRO_ASSET_IMAGE__handle__/u);
  assert.equal(emit.mock.callCount(), 1);
});

test("persistent file descriptor exhaustion surfaces the original error", async (t) => {
  const error = Object.assign(new Error("too many open files"), {
    code: "EMFILE",
  });
  const read = t.mock.method(fs, "readFile", () => Promise.reject(error));
  await assert.rejects(loadImage("photo.svg"), error);
  assert.equal(read.mock.callCount(), 5);
});

test("unrelated read errors are reported without retrying", async (t) => {
  const error = Object.assign(new Error("permission denied"), {
    code: "EACCES",
  });
  const read = t.mock.method(fs, "readFile", () => Promise.reject(error));
  await assert.rejects(loadImage("photo.svg"), error);
  assert.equal(read.mock.callCount(), 1);
});
