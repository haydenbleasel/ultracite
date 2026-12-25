import { describe, expect, test } from "bun:test";
import path from "node:path";

import { detectToolchain } from "../src/config-resolution";
import {
  detectVitePlus,
  vitePlusPresetUsage,
} from "../src/linters/vite-plus-config";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

describe("Vite+ preset detection", () => {
  test("recognizes a manually configured callback", () => {
    const source = `
import core from "ultracite/oxlint/core";
import fmt from "ultracite/oxfmt";

export default () => ({ lint: { extends: [core] }, fmt });
`;

    expect(vitePlusPresetUsage(source)).toEqual({ fmt: true, lint: true });
  });

  test("detects applied presets rather than imports or comments alone", () => {
    const source = `
import core from "ultracite/oxlint/core";
import fmt from "ultracite/oxfmt";
export default { lint: { rules: {} }, fmt: { /* ...fmt */ } };
`;

    expect(vitePlusPresetUsage(source)).toEqual({ fmt: false, lint: false });
  });
});

describe("Vite+ toolchain discovery", () => {
  const workspace = path.resolve("workspace");
  const project = path.join(workspace, "project");

  const config = `
import core from "ultracite/oxlint/core";
import fmt from "ultracite/oxfmt";
export default { lint: { extends: [core] }, fmt };
`;

  test("uses the nearest active config and honors Vite's filename precedence", () => {
    const files = {
      [path.join(workspace, "biome.json")]: "{}",
      [path.join(project, "package.json")]:
        '{"devDependencies":{"vite-plus":"catalog:"}}',
      [path.join(project, "vite.config.ts")]: config,
    };

    try {
      mockFileSystem(files);
      expect(detectToolchain(project)).toEqual({
        linter: "oxlint",
        vitePlus: {
          configPath: path.join(project, "vite.config.ts"),
          dir: project,
          fmt: true,
          lint: true,
        },
      });

      mockFileSystem({
        ...files,
        [path.join(project, "vite.config.js")]: "export default {};",
      });
      expect(detectVitePlus(project)).toBeNull();
    } finally {
      restoreFileSystemMock();
    }
  });

  test.each([
    ["oxlint.config.ts", "oxlint", true],
    ["biome.json", "biome", false],
    ["eslint.config.mjs", "eslint", false],
  ] as const)(
    "selects the active toolchain beside %s",
    (filename, linter, vitePlus) => {
      try {
        mockFileSystem({
          [path.join(project, "package.json")]:
            '{"devDependencies":{"vite-plus":"1.9.0"}}',
          [path.join(project, "vite.config.ts")]: config,
          [path.join(project, filename)]: "{}",
        });

        const active = detectToolchain(project);
        expect(active.linter).toBe(linter);
        expect(Boolean(active.vitePlus)).toBe(vitePlus);
      } finally {
        restoreFileSystemMock();
      }
    }
  );

  // A Bun config is an oxlint.config.ts too, but one written for `bun lint`,
  // so unlike Oxlint's it isn't Vite+'s to run.
  test("selects Bun beside an oxlint.config.ts written for Bun", () => {
    try {
      mockFileSystem({
        [path.join(project, "oxlint.config.ts")]:
          'import { defineConfig } from "ultracite/bun";\nexport default defineConfig({});\n',
        [path.join(project, "package.json")]:
          '{"devDependencies":{"vite-plus":"1.9.0"}}',
        [path.join(project, "vite.config.ts")]: config,
      });

      expect(detectToolchain(project)).toEqual({
        linter: "bun",
        vitePlus: undefined,
      });
    } finally {
      restoreFileSystemMock();
    }
  });
});
