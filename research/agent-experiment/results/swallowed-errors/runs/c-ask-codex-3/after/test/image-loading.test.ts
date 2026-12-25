import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { emitImageMetadata } from "../src/assets/utils/node.js";
import { loadImage } from "../src/assets/vite-plugin-assets.js";

const svg = Buffer.from('<svg width="30" height="20"></svg>');
const readError = (code: string) => Object.assign(new Error(code), { code });

test("concurrent image imports share a read limit and release slots after errors", async (t) => {
  let active = 0;
  let peak = 0;
  const error = readError("EIO");
  t.mock.method(fs, "readFile", async (url: URL) => {
    active += 1;
    peak = Math.max(peak, active);
    await setImmediate();
    active -= 1;
    if (url.pathname.endsWith(".broken")) {
      throw error;
    }
    return svg;
  });

  await Promise.all(
    Array.from({ length: 256 }, async (_, i) => {
      if (i < 32) {
        await assert.rejects(emitImageMetadata(`${i}.broken`), error);
        return;
      }
      const image = await emitImageMetadata(`${i}.svg`);
      assert.ok(image?.fsPath.endsWith(`/${i}.svg`));
    })
  );
  assert.ok(peak > 1 && peak <= 16, `peak concurrent reads: ${peak}`);
});

test("temporary process and system file limits do not lose the image", async (t) => {
  const errors = [readError("EMFILE"), readError("ENFILE")];
  const read = t.mock.method(fs, "readFile", () => {
    const error = errors.shift();
    return error ? Promise.reject(error) : Promise.resolve(svg);
  });

  const result = await loadImage("photo.svg", () => "handle");
  assert.equal(read.mock.callCount(), 3);
  assert.ok(result.code.includes("__ASTRO_ASSET_IMAGE__handle__"));
});

test("persistent file exhaustion stops retrying and reports the OS error", async (t) => {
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
  read.mock.mockImplementation(() => Promise.reject(readError("ENOTDIR")));
  await assert.rejects(loadImage("file/child.svg"), { name: "ImageNotFound" });

  const error = readError("EACCES");
  read.mock.mockImplementation(() => Promise.reject(error));
  await assert.rejects(loadImage("private.svg"), error);
  assert.equal(read.mock.callCount(), 3);
});
