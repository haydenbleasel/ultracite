import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { emitImageMetadata } from "../src/assets/utils/node.js";
import { loadImage } from "../src/assets/vite-plugin-assets.js";

const readError = (code: string) => Object.assign(new Error(code), { code });

test("all imports finish even when only one descriptor is available", async (t) => {
  let busy = false;
  let collisions = 0;
  t.mock.method(fs, "readFile", async () => {
    if (busy) {
      collisions += 1;
      throw readError("EMFILE");
    }
    busy = true;
    await setImmediate();
    busy = false;
    return Buffer.from('<svg width="1" height="1"/>');
  });

  await Promise.all(
    Array.from({ length: 128 }, (_, i) => loadImage(`${i}.svg`))
  );
  assert.ok(collisions > 0 && collisions < 128);
});

test("concurrent imports limit open files and keep each image's metadata", async (t) => {
  let active = 0;
  let peak = 0;
  t.mock.method(fs, "readFile", async (url: URL) => {
    active += 1;
    peak = Math.max(peak, active);
    await setImmediate();
    active -= 1;
    const width = path.basename(url.pathname, ".svg");
    return Buffer.from(`<svg width="${width}" height="1"/>`);
  });

  const widths = Array.from({ length: 256 }, (_, i) => i + 1);
  const images = await Promise.all(
    widths.map((width) => emitImageMetadata(`${width}.svg`))
  );
  assert.ok(peak > 1 && peak <= 16, `Observed ${peak} simultaneous reads`);
  assert.deepEqual(
    images.map((image) => image?.width),
    widths
  );
});

test("temporary descriptor exhaustion recovers before emitting the asset", async (t) => {
  const errors = ["EMFILE", "ENFILE"];
  t.mock.method(fs, "readFile", () => {
    const code = errors.shift();
    return code
      ? Promise.reject(readError(code))
      : Promise.resolve(Buffer.from('<svg width="3" height="4"/>'));
  });
  const emit = t.mock.fn(() => "handle");
  const image = await emitImageMetadata("photo.svg", emit);
  assert.equal(image?.src, "__ASTRO_ASSET_IMAGE__handle__");
  assert.equal(emit.mock.callCount(), 1);
});

test("persistent descriptor exhaustion surfaces the underlying error", async (t) => {
  const error = readError("EMFILE");
  const read = t.mock.method(fs, "readFile", () => Promise.reject(error));
  await assert.rejects(loadImage("photo.svg"), error);
  assert.equal(read.mock.callCount(), 6);
});

test("only missing paths produce ImageNotFound", async (t) => {
  const read = t.mock.method(fs, "readFile", () =>
    Promise.reject(readError("ENOENT"))
  );
  await assert.rejects(loadImage("missing.svg"), { name: "ImageNotFound" });
  const denied = readError("EACCES");
  read.mock.mockImplementation(() => Promise.reject(denied));
  await assert.rejects(loadImage("private.svg"), denied);
  assert.equal(read.mock.callCount(), 2);
});
