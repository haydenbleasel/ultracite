import { spawnSync } from "node:child_process";

import { expect, test } from "vitest";

import { settings } from "./settings.ts";

const signal = AbortSignal.timeout(5000);

test("reads the rate", async () => {
  settings.rate = 3;

  const started = Date.now();
  const response = await fetch("http://localhost", { signal });

  expect(Date.now() - started).toBeLessThan(100);

  if (response.ok) {
    expect(settings.rate).toBe(3);
  }
});

test("starts cold", async () => {
  const { subtract } = await import("./clean.ts");

  expect(spawnSync("node", ["--version"]).status).toBe(subtract(1, 1));
});

test.each([1, 2])("scales by %i", (factor) => {
  expect(settings.rate * factor).toBe(factor === 1 ? 2 : 4);
});
