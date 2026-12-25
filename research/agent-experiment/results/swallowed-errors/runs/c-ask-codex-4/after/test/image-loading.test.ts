import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { emitImageMetadata } from "../src/assets/utils/node.js";
import { loadImage } from "../src/assets/vite-plugin-assets.js";

const image = Buffer.from('<svg width="42" height="24"></svg>');

test("a burst of imports shares a bounded pool of image reads", async (t) => {
  let active = 0;
  let peak = 0;
  t.mock.method(fs, "readFile", async () => {
    active += 1;
    peak = Math.max(peak, active);
    await setImmediate();
    active -= 1;
    return image;
  });

  const paths = Array.from({ length: 256 }, (_, i) => `photo_${i}.svg`);
  const results = await Promise.all(
    paths.map((path) => emitImageMetadata(path))
  );
  assert.ok(peak > 1 && peak <= 16, `peak concurrent reads: ${peak}`);
  for (const [i, result] of results.entries()) {
    assert.ok(result);
    assert.ok(result.fsPath.endsWith(`/${paths[i]}`));
    assert.equal(result.width, 42);
  }
});

test("temporary file descriptor exhaustion does not lose an asset", async (t) => {
  const errors = ["EMFILE", "ENFILE"];
  t.mock.method(fs, "readFile", () => {
    const code = errors.shift();
    if (code) {
      return Promise.reject(Object.assign(new Error(code), { code }));
    }
    return Promise.resolve(image);
  });

  const { code } = await loadImage("market.svg", () => "market");
  assert.ok(code.includes("__ASTRO_ASSET_IMAGE__market__"));
});

test("persistent descriptor exhaustion stops retrying and reports EMFILE", async (t) => {
  const error = Object.assign(new Error("too many open files"), {
    code: "EMFILE",
  });
  const read = t.mock.method(fs, "readFile", () => Promise.reject(error));
  await assert.rejects(loadImage("market.svg"), error);
  assert.equal(read.mock.callCount(), 4);
});

test("missing images release read slots and still report ImageNotFound", async () => {
  await Promise.all(
    Array.from({ length: 32 }, (_, i) =>
      assert.rejects(loadImage(`missing-${i}.svg`), { name: "ImageNotFound" })
    )
  );
});

test("other filesystem failures retain their original error", async (t) => {
  const error = Object.assign(new Error("read failed"), { code: "EIO" });
  const read = t.mock.method(fs, "readFile", () => Promise.reject(error));
  await assert.rejects(loadImage("market.svg"), error);
  assert.equal(read.mock.callCount(), 1);
});
